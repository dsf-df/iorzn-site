#!/usr/bin/env python3
"""iorzn.com server-side store API — stdlib only, no dependencies.

Serves the blog/notes/plans store from /var/www/html/data.json and
regenerates SEO static pages + sitemap on every successful write.

Endpoints (binds 127.0.0.1:8001, behind nginx /api/ proxy):
  GET  /api/data  -> store JSON {"posts": [], "notes": [], "plans": []}
  POST /api/data  -> ADMIN ONLY: accept store JSON, validate, atomic write, regenerate
                    (requires X-Admin-Token from /api/admin-login, or X-Local-Key
                    matching /opt/iorzn/local.key for server-side automation)
  POST /api/comment       -> guestbook: append one visitor comment (rate-limited)
  POST /api/comment/react -> guestbook: +1/-1 like or emoji reaction on a comment
  GET  /health    -> {"ok": true}
  POST /api/admin-login -> {"password": "..."} -> {"ok": true, "token": "..."} (24h)
  GET  /api/admin-check?token=... -> {"ok": true/false}
  GET  /api/stats?token=... -> visitor stats parsed from the nginx access log
  POST /api/search-log -> {"q": "..."} -> logs a nav search term (JSONL, no IP)
  GET  /api/search-stats -> top searched terms {total, unique, top: [{q, n}]}

Admin password is stored salted+hashed in /opt/iorzn/admin.hash (salt$sha256),
never in plaintext; login tokens live only in server memory.

Usage:
  python3 app.py            # run server on 127.0.0.1:8001
  python3 app.py generate   # regenerate static pages + sitemap only
"""
import base64
import hashlib
import hmac
import html
import json
import os
import re
import secrets
import sys
import tempfile
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import shop_api  # bok shop backend

DATA_FILE = "/var/www/html/data.json"
POSTS_DIR = "/var/www/html/posts"
SITEMAP_FILE = "/var/www/html/sitemap.xml"
ROBOTS_FILE = "/var/www/html/robots.txt"
BASE_URL = "https://blog.iorzn.com"
HOST = "127.0.0.1"
PORT = 8001
MAX_BODY = 2 * 1024 * 1024  # 2 MB
MAX_MUSIC_BODY = 25 * 1024 * 1024  # 25 MB, base64 mp3
MUSIC_FILE = "/var/www/html/galen-no-footsteps.mp3"
MUSIC_META = "/var/www/html/music.json"
MAX_ITEMS = 2000
MAX_TITLE = 200
MAX_CONTENT = 100000

ADMIN_HASH_FILE = "/opt/iorzn/admin.hash"
ADMIN_TOKEN_TTL = 24 * 3600  # 24h
LOCAL_KEY_FILE = "/opt/iorzn/local.key"  # server-side secret for cron/automation
NGINX_LOG = "/var/log/nginx/access.log"
SEARCH_LOG_FILE = "/opt/iorzn/search-log.jsonl"
MAX_SEARCH_LOG = 5000
_ADMIN_TOKENS = {}  # token -> expiry epoch
_LOCAL_KEY = ""  # loaded at startup from LOCAL_KEY_FILE
_COMMENT_RATE = {}  # ip -> last guestbook post epoch
_COMMENT_MIN_GAP = 10  # seconds between guestbook posts from same IP
_LOG_RE = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) ([^"]*) HTTP[^"]*" (\d{3}) \d+ "[^"]*" "([^"]*)"')


def _fmt_ts(ts):
    try:
        return datetime.strptime(ts, "%d/%b/%Y:%H:%M:%S %z").strftime("%m-%d %H:%M")
    except ValueError:
        return ts


def _is_page(path):
    p = path.split("?", 1)[0]
    return p == "/" or p.startswith("/posts/") or p.endswith(".html")


def _parse_stats():
    by_ip = {}
    by_page = {}
    recent = []
    total = 0
    try:
        with open(NGINX_LOG, "r", errors="replace") as f:
            lines = f.readlines()[-3000:]
    except OSError:
        return {"ok": True, "total": 0, "uniqueIps": 0, "byIp": [], "byPage": [],
                "recent": [], "note": "日志文件不可读"}
    for line in lines:
        m = _LOG_RE.match(line)
        if not m:
            continue
        ip, ts, method, raw_path, status, _ua = m.groups()
        if method != "GET" or status not in ("200", "304"):
            continue
        path = raw_path.split("?", 1)[0]
        if not _is_page(path):
            continue
        total += 1
        label = "本机" if ip in ("127.0.0.1", "::1") else ip
        e = by_ip.setdefault(label, {"ip": label, "visits": 0, "pages": set(), "last": ts})
        e["visits"] += 1
        e["pages"].add(path)
        e["last"] = ts
        by_page[path] = by_page.get(path, 0) + 1
        recent.append({"time": _fmt_ts(ts), "ip": label, "path": path})
    by_ip_list = [{"ip": v["ip"], "visits": v["visits"], "pages": sorted(v["pages"]),
                   "last": _fmt_ts(v["last"])}
                  for v in sorted(by_ip.values(), key=lambda x: -x["visits"])[:50]]
    by_page_list = [{"path": k, "count": v}
                    for k, v in sorted(by_page.items(), key=lambda kv: -kv[1])]
    unique = len([v for v in by_ip.values() if v["ip"] != "本机"])
    return {"ok": True, "total": total, "uniqueIps": unique, "byIp": by_ip_list,
            "byPage": by_page_list, "recent": recent[-30:][::-1],
            "note": "2026-11-15 16:41 之前的访问没有记录真实 IP，都显示为“本机”。"}


def _log_search(q):
    q = (q or "").strip().lower()
    if len(q) < 2 or len(q) > 100:
        return False
    try:
        line = json.dumps({"ts": int(time.time() * 1000), "q": q}, ensure_ascii=False) + "\n"
        with open(SEARCH_LOG_FILE, "a", encoding="utf-8") as f:
            f.write(line)
        if os.path.getsize(SEARCH_LOG_FILE) > 512 * 1024:
            with open(SEARCH_LOG_FILE, "r", encoding="utf-8") as f:
                lines = f.readlines()[-MAX_SEARCH_LOG:]
            with open(SEARCH_LOG_FILE, "w", encoding="utf-8") as f:
                f.writelines(lines)
        return True
    except OSError:
        return False


def _search_stats():
    counts = {}
    try:
        with open(SEARCH_LOG_FILE, "r", encoding="utf-8") as f:
            for line in f:
                try:
                    q = json.loads(line).get("q") or ""
                except ValueError:
                    continue
                if q:
                    counts[q] = counts.get(q, 0) + 1
    except OSError:
        pass
    top = sorted(counts.items(), key=lambda kv: -kv[1])[:20]
    return {"total": sum(counts.values()), "unique": len(counts),
            "top": [{"q": q, "n": n} for q, n in top]}


def _admin_check_password(pw):
    try:
        with open(ADMIN_HASH_FILE, "r") as f:
            salt, want = f.read().strip().split("$", 1)
    except (OSError, ValueError):
        return False
    got = hashlib.sha256((salt + pw).encode("utf-8")).hexdigest()
    return hmac.compare_digest(got, want)


def _admin_new_token():
    token = secrets.token_urlsafe(32)
    _ADMIN_TOKENS[token] = time.time() + ADMIN_TOKEN_TTL
    return token


def _load_local_key():
    global _LOCAL_KEY
    try:
        with open(LOCAL_KEY_FILE, "r") as f:
            _LOCAL_KEY = f.read().strip()
    except OSError:
        _LOCAL_KEY = ""


def _admin_token_valid(token):
    exp = _ADMIN_TOKENS.get(token or "")
    if not exp:
        return False
    if exp < time.time():
        _ADMIN_TOKENS.pop(token, None)
        return False
    return True


def _write_authorized(headers):
    """True if the request may overwrite the whole store: a valid admin
    token (X-Admin-Token) or the server-side local key (X-Local-Key)."""
    tok = headers.get("X-Admin-Token") or ""
    if tok and _admin_token_valid(tok):
        return True
    key = headers.get("X-Local-Key") or ""
    if key and _LOCAL_KEY and hmac.compare_digest(key, _LOCAL_KEY):
        return True
    return False

SAFE_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def empty_store():
    return {"posts": [], "notes": [], "plans": [], "comments": []}


def load_store():
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return {
                "posts": data.get("posts") if isinstance(data.get("posts"), list) else [],
                "notes": data.get("notes") if isinstance(data.get("notes"), list) else [],
                "plans": data.get("plans") if isinstance(data.get("plans"), list) else [],
                "comments": data.get("comments") if isinstance(data.get("comments"), list) else [],
            }
    except FileNotFoundError:
        pass
    except (ValueError, OSError):
        pass
    return empty_store()


def _clean_item(item, kind):
    """Validate + normalise one post/note/plan. Returns dict or None."""
    if not isinstance(item, dict):
        return None
    item_id = item.get("id")
    title = item.get("title")
    if not isinstance(item_id, str) or not item_id.strip() or len(item_id) > 64:
        return None
    if not isinstance(title, str) or not title.strip() or len(title) > MAX_TITLE:
        return None
    now = int(item.get("updatedAt") or item.get("createdAt") or 0) or 0
    created = int(item.get("createdAt") or now) or 0
    if kind == "plan":
        status = item.get("status")
        if status not in ("todo", "doing", "done"):
            status = "todo"
        try:
            progress = int(item.get("progress") or 0)
        except (TypeError, ValueError):
            progress = 0
        progress = max(0, min(100, progress))
        if status == "done":
            progress = 100
        due = item.get("due") if isinstance(item.get("due"), str) else ""
        desc = item.get("desc") if isinstance(item.get("desc"), str) else ""
        return {
            "id": item_id, "title": title, "desc": desc[:2000],
            "status": status, "progress": progress, "due": due[:20],
            "createdAt": created, "updatedAt": now,
        }
    content = item.get("content")
    if content is None:
        content = ""
    if not isinstance(content, str) or len(content) > MAX_CONTENT:
        return None
    tags = item.get("tags")
    if not isinstance(tags, list):
        tags = []
    tags = [str(t)[:40] for t in tags if isinstance(t, str) and t.strip()][:8]
    return {
        "id": item_id, "title": title, "content": content,
        "tags": tags, "pinned": bool(item.get("pinned")),
        "createdAt": created, "updatedAt": now,
    }


EMOJIS = ("👍", "❤️", "😂", "🔥", "😮", "👏")

def _clean_comment(item):
    """Validate + normalise one guestbook comment. Returns dict or None."""
    if not isinstance(item, dict):
        return None
    item_id = item.get("id")
    name = item.get("name") or "访客"
    text = item.get("text")
    if not isinstance(item_id, str) or not item_id.strip() or len(item_id) > 64:
        return None
    if not isinstance(text, str) or not text.strip() or len(text) > 2000:
        return None
    video = item.get("video") if isinstance(item.get("video"), str) else ""
    emoji = item.get("emoji") if item.get("emoji") in EMOJIS else ""
    likes = item.get("likes")
    try:
        likes = int(likes or 0)
    except (TypeError, ValueError):
        likes = 0
    likes = max(0, min(100000, likes))
    reactions = item.get("reactions") if isinstance(item.get("reactions"), dict) else {}
    reactions = {e: max(0, min(100000, int(reactions.get(e) or 0))) for e in EMOJIS if reactions.get(e)}
    created = int(item.get("createdAt") or 0) or 0
    return {
        "id": item_id, "name": str(name)[:40], "text": text[:2000],
        "video": video[:500], "emoji": emoji, "likes": likes,
        "reactions": reactions, "createdAt": created,
    }


def validate_store(obj):
    """Return a cleaned store dict, or None if the top-level shape is bad."""
    if not isinstance(obj, dict):
        return None
    for key in ("posts", "notes", "plans"):
        if key not in obj or not isinstance(obj[key], list):
            return None
        if len(obj[key]) > MAX_ITEMS:
            return None
    if "comments" in obj and (not isinstance(obj["comments"], list) or len(obj["comments"]) > MAX_ITEMS):
        return None
    cleaned = empty_store()
    for key, kind in (("posts", "post"), ("notes", "note"), ("plans", "plan")):
        seen = set()
        for raw in obj[key]:
            item = _clean_item(raw, kind)
            if item is None:
                return None
            if item["id"] in seen:
                return None
            seen.add(item["id"])
            cleaned[key].append(item)
    seen = set()
    for raw in obj.get("comments") or []:
        item = _clean_comment(raw)
        if item is None:
            return None
        if item["id"] in seen:
            return None
        seen.add(item["id"])
        cleaned["comments"].append(item)
    return cleaned


def atomic_write(path, text):
    """Write text atomically (tmp file in same dir + rename)."""
    directory = os.path.dirname(path)
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def save_store(store):
    atomic_write(DATA_FILE, json.dumps(store, ensure_ascii=False, indent=2))


def ensure_store_file():
    if not os.path.exists(DATA_FILE):
        save_store(empty_store())


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def linkify(h):
    """Turn ![alt](url) into images, [text](url) and bare https:// URLs into links.
    .apk links get download so a click downloads the file instead of navigating."""
    import re as _re

    def _img(m):
        a, u = m.group(1), m.group(2)
        return '<img src="' + u + '" alt="' + a + '" loading="lazy">'

    h = _re.sub(r"!\[([^\]]*)\]\((https?://[^)\s]+)\)", _img, h)

    def _md(m):
        t, u = m.group(1), m.group(2)
        dl = " download" if _re.search(r"\.apk(\?|$)", u, _re.I) else ""
        return '<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + t + "</a>"

    h = _re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", _md, h)

    def _bare(m):
        pre, u = m.group(1), m.group(2)
        dl = " download" if _re.search(r"\.apk(\?|$)", u, _re.I) else ""
        return pre + '<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + u + "</a>"

    return _re.sub(r"(^|[\s>])(https?://[^\s<]+)", _bare, h)


def excerpt(text, n=150):
    t = " ".join(str(text or "").split())
    return (t[:n] + "…") if len(t) > n else t


def fmt_date(ts):
    try:
        d = datetime.fromtimestamp(int(ts) / 1000, tz=timezone.utc)
        return d.strftime("%Y-%m-%d")
    except (TypeError, ValueError, OSError):
        return ""


def _strip_md(text):
    t = str(text or "")
    t = re.sub(r"```[\s\S]*?```", " ", t)
    t = re.sub(r"!\[([^\]]*)\]\([^)]*\)", " ", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"`([^`]*)`", r"\1", t)
    t = re.sub(r"\*\*([^*]*)\*\*", r"\1", t)
    t = re.sub(r"^#{1,6}\s*", "", t, flags=re.M)
    t = re.sub(r"^>\s*", "", t, flags=re.M)
    t = re.sub(r"^\s*[-*]\s+", "", t, flags=re.M)
    return t


def _md_inline(src):
    stash = []

    def keep(h):
        stash.append(h)
        return "\x00%d\x00" % (len(stash) - 1)

    s = esc(src)
    s = re.sub(r"`([^`\n]+)`", lambda m: keep("<code>" + m.group(1) + "</code>"), s)
    s = re.sub(r"!\[([^\]]*)\]\((https?://[^)\s]+|/[^)\s]+)\)",
               lambda m: keep('<img src="' + m.group(2) + '" alt="' + m.group(1) + '" loading="lazy">'), s)

    def _a(m):
        u = m.group(2)
        dl = " download" if re.search(r"\.apk(\?|$)", u, re.I) else ""
        return keep('<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + m.group(1) + "</a>")

    s = re.sub(r"\[([^\]]+)\]\(((?:https?://|/)[^)\s]+)\)", _a, s)

    def _bare(m):
        u = m.group(2)
        dl = " download" if re.search(r"\.apk(\?|$)", u, re.I) else ""
        return m.group(1) + '<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + u + "</a>"

    s = re.sub(r"(^|[\s>（(])(https?://[^\s<，。；：！？、）)】》」』\"]+)", _bare, s)
    s = re.sub(r"\*\*([^*\n]+?)\*\*", r"<strong>\1</strong>", s)
    for _ in range(2):
        s = re.sub(r"\x00(\d+)\x00", lambda m: stash[int(m.group(1))], s)
    return s


def render_md(text):
    lines = str(text or "").replace("\r", "").split("\n")
    out, para, i = [], [], 0

    def flush():
        if para:
            out.append("<p>" + "<br>".join(_md_inline(x) for x in para) + "</p>")
            del para[:]

    while i < len(lines):
        t = lines[i].strip()
        if t.startswith("```"):
            flush()
            buf = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            out.append("<pre><code>" + esc("\n".join(buf)) + "</code></pre>")
            continue
        if not t:
            flush(); i += 1
            continue
        m = re.match(r"^(#{1,6})\s+(.+)$", t)
        if m:
            flush()
            tag = "h4" if len(m.group(1)) >= 3 else "h3"
            out.append("<" + tag + ">" + _md_inline(m.group(2)) + "</" + tag + ">")
            i += 1
            continue
        if re.match(r"^(-{3,}|\*{3,})$", t):
            flush(); out.append("<hr>"); i += 1
            continue
        if t.startswith(">"):
            flush()
            q = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                q.append(re.sub(r"^>\s?", "", lines[i].strip())); i += 1
            out.append("<blockquote><p>" + "<br>".join(_md_inline(x) for x in q) + "</p></blockquote>")
            continue
        ul, ol = re.compile(r"^[-*]\s+"), re.compile(r"^\d+[.、)]\s+")
        if ul.match(t) or ol.match(t):
            flush()
            rx = ol if ol.match(t) else ul
            items = []
            while i < len(lines) and rx.match(lines[i].strip()):
                items.append(_md_inline(rx.sub("", lines[i].strip(), count=1))); i += 1
            tag = "ol" if rx is ol else "ul"
            out.append("<" + tag + "><li>" + "</li><li>".join(items) + "</li></" + tag + ">")
            continue
        para.append(t)
        i += 1
    flush()
    return "\n".join(out)


PAGE_CSS = """
:root{--bg:#f2f3f5;--card:rgba(255,255,255,.78);--ink:#1f2329;--soft:#4b5563;--muted:#8a94a3;--line:#e5e7eb;--accent:#e5484d;--accent-d:#c92a2e;--grad:linear-gradient(90deg,#e5484d,#ff8a4c 45%,#8b5cf6);--code:#14161a}
html[data-theme=dark]{--bg:#17191d;--card:rgba(31,34,39,.82);--ink:#e8eaed;--soft:#c3c9d1;--muted:#9aa3af;--line:#2e3238}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;color:var(--ink);background:var(--bg);font-family:Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;line-height:1.8;-webkit-font-smoothing:antialiased;min-height:100vh}
body::before{content:"";position:fixed;inset:0;z-index:-1;background:radial-gradient(46vmax 46vmax at 0% 0%,rgba(229,72,77,.18),transparent 62%),radial-gradient(40vmax 40vmax at 100% 30%,rgba(139,92,246,.16),transparent 62%),radial-gradient(44vmax 44vmax at 30% 110%,rgba(255,170,80,.16),transparent 62%)}
#bar{position:fixed;left:0;top:0;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:var(--grad);z-index:50;box-shadow:0 0 10px rgba(229,72,77,.5)}
header.top{position:sticky;top:0;z-index:40;backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px);background:var(--card);border-bottom:1px solid var(--line)}
header.top div{max-width:860px;margin:0 auto;padding:0 20px;height:56px;display:flex;align-items:center;gap:12px}
header.top a.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:700;letter-spacing:.03em}
header.top a.brand img{width:30px;height:30px;border-radius:8px}
header.top a.brand span{background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
header.top .sp{flex:1}header.top a.nav{color:var(--soft);text-decoration:none;font-size:14px}header.top a.nav:hover{color:var(--accent)}
main{max-width:800px;margin:28px auto 60px;padding:34px clamp(20px,5vw,50px) 30px;background:var(--card);border:1px solid var(--line);border-radius:20px;box-shadow:0 24px 50px -30px rgba(16,24,40,.45);backdrop-filter:blur(10px)}
@media(max-width:860px){main{margin:16px 12px 40px}}
.kind{display:inline-block;font-size:12px;letter-spacing:.2em;color:#fff;background:var(--grad);border-radius:99px;padding:1px 12px}
h1{font-family:"LXGW WenKai","Songti SC","Noto Serif SC",serif;font-size:clamp(26px,4vw,34px);line-height:1.38;margin:14px 0 10px}
.meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;color:var(--muted);font-size:13.5px;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:6px}
.tag{font-size:12.5px;color:var(--accent-d);background:rgba(229,72,77,.1);border-radius:99px;padding:0 10px;line-height:1.8}
html[data-theme=dark] .tag{color:#ff9a9d;background:rgba(229,72,77,.18)}
.body{font-size:17px;line-height:2;letter-spacing:.01em}.body p{margin:0 0 1.25em}
.body h3,.body h4{font-family:"LXGW WenKai","Songti SC","Noto Serif SC",serif;line-height:1.45;margin:2em 0 .7em;scroll-margin-top:76px}
.body h3{font-size:1.38em;padding-bottom:.35em;border-bottom:1px solid var(--line);position:relative}
.body h3::before{content:"";position:absolute;left:-14px;top:.22em;width:5px;height:1em;border-radius:3px;background:linear-gradient(180deg,#e5484d,#8b5cf6)}
.body h4{font-size:1.14em;color:var(--accent-d)}html[data-theme=dark] .body h4{color:#ff8b8f}
.body a{color:var(--accent-d);text-decoration:underline;text-decoration-color:rgba(229,72,77,.35);text-decoration-thickness:1.5px;text-underline-offset:.2em;word-break:break-word}.body a:hover{text-decoration-color:var(--accent)}
html[data-theme=dark] .body a{color:#ff8b8f}
.body ul,.body ol{margin:0 0 1.25em;padding-left:1.4em}.body li{margin:.35em 0}.body li::marker{color:var(--accent);font-weight:700}
.body blockquote{margin:1.4em 0;padding:.9em 1.2em;border-left:4px solid var(--accent);border-radius:0 12px 12px 0;background:linear-gradient(90deg,rgba(229,72,77,.09),rgba(229,72,77,.02));color:var(--soft)}.body blockquote p{margin:0}
.body code{font-family:"JetBrains Mono","SF Mono",ui-monospace,Menlo,Consolas,monospace;font-size:.86em;padding:.15em .45em;border-radius:6px;background:rgba(229,72,77,.09);color:var(--accent-d);word-break:break-word}
html[data-theme=dark] .body code{background:rgba(255,255,255,.08);color:#ffb4b7}
.body pre{position:relative;margin:1.4em 0;padding:34px 18px 16px;border-radius:12px;background:var(--code);color:#e6e8ec;overflow-x:auto;font-size:14px;line-height:1.7;border:1px solid rgba(255,255,255,.06)}
.body pre::before{content:"";position:absolute;left:14px;top:12px;width:10px;height:10px;border-radius:50%;background:#ff5f57;box-shadow:16px 0 #febc2e,32px 0 #28c840}
.body pre code{display:block;padding:0;background:none;color:inherit;font-size:inherit;white-space:pre}
.body img{display:block;max-width:100%;height:auto;margin:1.6em auto;border-radius:14px;box-shadow:0 16px 36px -20px rgba(16,24,40,.55)}
.body hr{border:0;height:1px;margin:2.2em 0;background:linear-gradient(90deg,transparent,var(--accent),transparent);opacity:.5}
.body strong{font-weight:700;background:linear-gradient(transparent 62%,rgba(255,190,90,.32) 0)}
.foot{margin-top:30px;padding-top:18px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;color:var(--muted);font-size:14px}
.foot a{color:var(--accent-d);text-decoration:none;font-weight:600}.foot a:hover{text-decoration:underline}
#up{position:fixed;right:18px;bottom:22px;width:44px;height:44px;border-radius:50%;border:0;cursor:pointer;background:var(--card);color:var(--accent);font-size:18px;box-shadow:0 8px 22px -8px rgba(16,24,40,.45);opacity:0;transform:translateY(16px);pointer-events:none;transition:opacity .3s,transform .4s}#up.on{opacity:1;transform:none;pointer-events:auto}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}#up{transition:none}}
"""

PAGE_JS = """(function(){var r=document.documentElement;try{if(localStorage.getItem('tg-theme')==='dark')r.setAttribute('data-theme','dark')}catch(e){}
var b=document.getElementById('bar'),u=document.getElementById('up'),t=0;
function f(){t=0;var m=Math.max(1,r.scrollHeight-innerHeight),y=pageYOffset||r.scrollTop||0;b.style.transform='scaleX('+Math.min(1,y/m).toFixed(4)+')';u.classList.toggle('on',y>480)}
addEventListener('scroll',function(){if(!t)t=requestAnimationFrame(f)},{passive:true});f();
u.addEventListener('click',function(){scrollTo({top:0,behavior:'smooth'})});})();"""


def render_page(kind, item):
    label = "博客" if kind == "blog" else "心得"
    title = item["title"]
    desc = excerpt(_strip_md(item.get("content", "")), 150) or title
    date = fmt_date(item.get("updatedAt") or item.get("createdAt"))
    tags = item.get("tags") or []
    mins = max(1, -(-len(re.sub(r"\s", "", str(item.get("content", "")))) // 400))
    body = render_md(item.get("content", ""))
    tags_html = "".join('<span class="tag">' + esc(t) + "</span>" for t in tags)
    # Share card: pre-rendered 1200x630 JPEG (X prefers jpg/png over webp); fallback: homepage card
    _ogfile = os.path.join("/var/www/html/blog-assets/og-posts", kind + "-" + str(item["id"]) + ".jpg")
    if not os.path.exists(_ogfile) and kind == "blog":
        _ogfile = os.path.join("/var/www/html/blog-assets/og-posts", str(item["id"]) + ".jpg")
    _ogimg = (BASE_URL + "/blog-assets/og-posts/" + os.path.basename(_ogfile)) if os.path.exists(_ogfile) else (BASE_URL + "/blog-assets/og-home.jpg")
    url = BASE_URL + "/posts/" + kind + "-" + esc(item["id"]) + ".html"
    return (
        "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n"
        "<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        "<title>" + esc(title) + " | 从零开始学习</title>\n"
        "<meta name=\"description\" content=\"" + esc(desc) + "\">\n"
        "<meta property=\"og:title\" content=\"" + esc(title) + "\">\n"
        "<meta property=\"og:description\" content=\"" + esc(desc) + "\">\n"
        "<meta property=\"og:type\" content=\"article\">\n"
        "<meta property=\"og:site_name\" content=\"从零开始学习\">\n"
        "<meta property=\"og:locale\" content=\"zh_CN\">\n"
        "<meta property=\"og:url\" content=\"" + url + "\">\n"
        "<meta property=\"og:image\" content=\"" + esc(_ogimg) + "\">\n"
        "<meta property=\"og:image:secure_url\" content=\"" + esc(_ogimg) + "\">\n"
        "<meta property=\"og:image:type\" content=\"image/jpeg\">\n"
        "<meta property=\"og:image:width\" content=\"1200\">\n"
        "<meta property=\"og:image:height\" content=\"630\">\n"
        "<meta property=\"og:image:alt\" content=\"" + esc(title) + "\">\n"
        "<meta name=\"twitter:card\" content=\"summary_large_image\">\n"
        "<meta name=\"twitter:title\" content=\"" + esc(title) + "\">\n"
        "<meta name=\"twitter:description\" content=\"" + esc(desc) + "\">\n"
        "<meta name=\"twitter:image\" content=\"" + esc(_ogimg) + "\">\n"
        "<meta name=\"twitter:image:alt\" content=\"" + esc(title) + "\">\n"
        "<meta name=\"theme-color\" content=\"#e5484d\">\n"
        "<link rel=\"canonical\" href=\"" + url + "\">\n"
        "<link rel=\"icon\" type=\"image/webp\" href=\"/prone-icon.webp\">\n"
        "<link rel=\"stylesheet\" href=\"https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/style.css\">\n"
        "<style>" + PAGE_CSS + "</style>\n"
        "</head>\n<body>\n<div id=\"bar\"></div>\n"
        "<header class=\"top\"><div><a class=\"brand\" href=\"" + BASE_URL + "/\"><img src=\"/prone-icon.webp\" alt=\"\"><span>从零开始学习</span></a>"
        "<span class=\"sp\"></span><a class=\"nav\" href=\"" + BASE_URL + "/\">← 返回首页</a></div></header>\n"
        "<main>\n<span class=\"kind\">" + label + "</span>\n<h1>" + esc(title) + "</h1>\n"
        "<div class=\"meta\"><span>" + esc(date) + "</span><span>约 " + str(mins) + " 分钟阅读</span>" + tags_html + "</div>\n"
        "<article class=\"body\">\n" + body + "\n</article>\n"
        "<div class=\"foot\"><a href=\"" + BASE_URL + "/\">← 返回首页</a><span>从零开始学习 · iorzn</span></div>\n"
        "</main>\n<button id=\"up\" type=\"button\" aria-label=\"回到顶部\">↑</button>\n"
        "<script>" + PAGE_JS + "<\/script>\n"
        "</body>\n</html>\n"
    )


def generate():
    """Regenerate static post pages, sitemap.xml and robots.txt."""
    store = load_store()
    os.makedirs(POSTS_DIR, exist_ok=True)
    pages = []  # (url, lastmod)
    wanted = set()
    for key, kind in (("posts", "blog"), ("notes", "note")):
        for item in store[key]:
            if not SAFE_ID.match(item.get("id", "")):
                continue
            name = kind + "-" + item["id"] + ".html"
            wanted.add(name)
            atomic_write(os.path.join(POSTS_DIR, name), render_page(kind, item))
            pages.append((BASE_URL + "/posts/" + name,
                          fmt_date(item.get("updatedAt") or item.get("createdAt"))))
    # Remove stale generated pages (only our own kind-<id>.html pattern).
    for name in os.listdir(POSTS_DIR):
        if name not in wanted and re.match(r"^(blog|note)-[A-Za-z0-9_-]+\.html$", name):
            try:
                os.unlink(os.path.join(POSTS_DIR, name))
            except OSError:
                pass
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    urls = [(BASE_URL + "/", today)] + pages
    sitemap = (
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
        "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
    )
    for url, lastmod in urls:
        sitemap += "  <url><loc>" + esc(url) + "</loc>"
        if lastmod:
            sitemap += "<lastmod>" + esc(lastmod) + "</lastmod>"
        sitemap += "</url>\n"
    sitemap += "</urlset>\n"
    atomic_write(SITEMAP_FILE, sitemap)
    atomic_write(ROBOTS_FILE,
                 "User-agent: *\nAllow: /\nSitemap: " + BASE_URL + "/sitemap.xml\n")
    return len(pages)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep logs quiet
        sys.stderr.write("iorzn-api: %s\n" % (fmt % args))

    def _send_json(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/shop/api/"):
            shop_api.handle_get(self)
            return
        if self.path == "/api/data":
            self._send_json(200, load_store())
        elif self.path == "/health":
            self._send_json(200, {"ok": True})
        elif self.path.startswith("/api/admin-check"):
            token = ""
            if "token=" in self.path:
                token = self.path.split("token=", 1)[1].split("&")[0]
            self._send_json(200, {"ok": _admin_token_valid(token)})
        elif self.path.startswith("/api/stats"):
            token = ""
            if "token=" in self.path:
                token = self.path.split("token=", 1)[1].split("&")[0]
            if not _admin_token_valid(token):
                self._send_json(401, {"ok": False, "error": "login required"})
            else:
                self._send_json(200, _parse_stats())
        elif self.path == "/api/search-stats":
            self._send_json(200, _search_stats())
        else:
            self._send_json(404, {"ok": False, "error": "not found"})


    def _handle_music_upload(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_MUSIC_BODY:
            self._send_json(413, {"ok": False, "error": "file too large (max 15 MB mp3)"})
            return
        try:
            raw = self.rfile.read(length)
            obj = json.loads(raw.decode("utf-8"))
            data = obj.get("data") or ""
            if "," in data:
                data = data.split(",", 1)[1]
            blob = base64.b64decode(data, validate=True)
        except Exception:
            self._send_json(400, {"ok": False, "error": "invalid upload"})
            return
        if len(blob) > 15 * 1024 * 1024 or len(blob) < 1024:
            self._send_json(400, {"ok": False, "error": "file too large or too small"})
            return
        if not (blob[:3] == b"ID3" or blob[:2] == b"\xff\xfb" or blob[:2] == b"\xff\xf3" or blob[:2] == b"\xff\xf2"):
            self._send_json(400, {"ok": False, "error": "not an mp3 file"})
            return
        title = str(obj.get("title") or "No Footsteps to Follow")[:200]
        try:
            atomic_write(MUSIC_FILE, "")  # placeholder replaced below
            with open(MUSIC_FILE, "wb") as f:
                f.write(blob)
            os.chmod(MUSIC_FILE, 0o644)
            meta = {"title": title, "file": "galen-no-footsteps.mp3",
                    "size": len(blob), "updatedAt": int(datetime.now(timezone.utc).timestamp() * 1000)}
            atomic_write(MUSIC_META, json.dumps(meta, ensure_ascii=False, indent=2))
        except OSError as e:
            self._send_json(500, {"ok": False, "error": "write failed: %s" % e})
            return
        self._send_json(200, {"ok": True, "title": title, "size": len(blob)})

    def _read_json_body(self, max_len):
        """Read + parse a JSON request body. Returns (obj, err_status or 0)."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > max_len:
            return None, 413
        try:
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8")), 0
        except (ValueError, UnicodeDecodeError):
            return None, 400

    def _handle_comment(self):
        """Guestbook: append one visitor comment (no admin login needed)."""
        obj, err = self._read_json_body(8192)
        if err:
            self._send_json(err, {"ok": False, "error": "invalid json" if err == 400 else "payload too large or empty"})
            return
        ip = self.headers.get("X-Real-IP") or self.client_address[0]
        now = time.time()
        last = _COMMENT_RATE.get(ip, 0)
        if now - last < _COMMENT_MIN_GAP:
            self._send_json(429, {"ok": False, "error": "too fast, wait a moment"})
            return
        text = obj.get("text")
        emoji0 = obj.get("emoji") if obj.get("emoji") in EMOJIS else ""
        if (not isinstance(text, str) or not text.strip()) and emoji0:
            text = emoji0  # emoji-only guestbook message
        if not isinstance(text, str) or not text.strip() or len(text) > 2000:
            self._send_json(400, {"ok": False, "error": "text required (max 2000 chars)"})
            return
        name = obj.get("name") if isinstance(obj.get("name"), str) else ""
        video = ""  # video link box removed from the guestbook; never store one
        emoji = obj.get("emoji") if obj.get("emoji") in EMOJIS else ""
        comment = {
            "id": secrets.token_hex(8),
            "name": (name.strip() or "访客")[:40],
            "text": text.strip()[:2000],
            "video": video.strip()[:500],
            "emoji": emoji,
            "likes": 0, "reactions": {},
            "createdAt": int(now * 1000),
        }
        try:
            store = load_store()
            store["comments"] = store.get("comments") or []
            store["comments"].append(comment)
            save_store(store)
        except OSError as e:
            self._send_json(500, {"ok": False, "error": "write failed: %s" % e})
            return
        _COMMENT_RATE[ip] = now
        self._send_json(200, {"ok": True, "comment": comment})

    def _handle_comment_react(self):
        """Guestbook like/reaction: apply a +1/-1 delta to one comment."""
        obj, err = self._read_json_body(1024)
        if err:
            self._send_json(err, {"ok": False, "error": "invalid json" if err == 400 else "payload too large or empty"})
            return
        cid = obj.get("id")
        delta = obj.get("delta")
        if not isinstance(cid, str) or delta not in (1, -1):
            self._send_json(400, {"ok": False, "error": "bad request"})
            return
        emoji = obj.get("emoji") if obj.get("emoji") in EMOJIS else ""
        try:
            store = load_store()
            target = None
            for c in store.get("comments") or []:
                if c.get("id") == cid:
                    target = c
                    break
            if target is None:
                self._send_json(404, {"ok": False, "error": "comment not found"})
                return
            if emoji:
                r = target.get("reactions") or {}
                r[emoji] = max(0, min(100000, int(r.get(emoji) or 0) + delta))
                target["reactions"] = r
            else:
                target["likes"] = max(0, min(100000, int(target.get("likes") or 0) + delta))
            save_store(store)
        except OSError as e:
            self._send_json(500, {"ok": False, "error": "write failed: %s" % e})
            return
        self._send_json(200, {"ok": True, "likes": target.get("likes", 0), "reactions": target.get("reactions") or {}})

    def _deny_unsupported(self):
        """PUT/PATCH/DELETE are not part of the API: admin-only, and then still unsupported."""
        if not _write_authorized(self.headers):
            self._send_json(401, {"ok": False, "error": "login required"})
        else:
            self._send_json(405, {"ok": False, "error": "method not allowed"})

    do_PUT = _deny_unsupported
    do_PATCH = _deny_unsupported
    do_DELETE = _deny_unsupported

    def do_POST(self):
        if self.path.startswith("/shop/api/"):
            shop_api.handle_post(self)
            return
        if self.path == "/api/music":
            self._send_json(403, {"ok": False, "error": "music upload disabled"})
            return
        if self.path == "/api/search-log":
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                length = 0
            if length <= 0 or length > 1024:
                self._send_json(413, {"ok": False, "error": "payload too large or empty"})
                return
            try:
                raw = self.rfile.read(length)
                obj = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                self._send_json(400, {"ok": False, "error": "invalid json"})
                return
            self._send_json(200, {"ok": _log_search(str(obj.get("q") or ""))})
            return
        if self.path == "/api/admin-login":
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                length = 0
            if length <= 0 or length > 4096:
                self._send_json(413, {"ok": False, "error": "payload too large or empty"})
                return
            try:
                raw = self.rfile.read(length)
                obj = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                self._send_json(400, {"ok": False, "error": "invalid json"})
                return
            pw = str(obj.get("password") or "")
            if _admin_check_password(pw):
                self._send_json(200, {"ok": True, "token": _admin_new_token()})
            else:
                time.sleep(1)
                self._send_json(401, {"ok": False, "error": "wrong password"})
            return
        if self.path == "/api/comment":
            self._handle_comment()
            return
        if self.path == "/api/comment/react":
            self._handle_comment_react()
            return
        if self.path != "/api/data":
            self._send_json(404, {"ok": False, "error": "not found"})
            return
        if not _write_authorized(self.headers):
            self._send_json(401, {"ok": False, "error": "login required"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self._send_json(413, {"ok": False, "error": "payload too large or empty"})
            return
        try:
            raw = self.rfile.read(length)
            obj = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self._send_json(400, {"ok": False, "error": "invalid json"})
            return
        store = validate_store(obj)
        if store is None:
            self._send_json(400, {"ok": False, "error": "invalid store shape"})
            return
        try:
            save_store(store)
            generate()
        except OSError as e:
            self._send_json(500, {"ok": False, "error": "write failed: %s" % e})
            return
        self._send_json(200, {"ok": True})


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "generate":
        ensure_store_file()
        print("generated %d pages" % generate())
        return
    _load_local_key()
    ensure_store_file()
    generate()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    sys.stderr.write("iorzn-api listening on %s:%d\n" % (HOST, PORT))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
