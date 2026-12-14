# -*- coding: utf-8 -*-
"""Daily AI deals crawler for AI福利社 (nav site). Runs on Altare sandbox.
Sources: radar.zsyvoid.com daily, ai-welfare-hub sites.json, OpenRouter free
models, AcmeFree (AI discounts + freebies), eSIM Planet, US Credit Card Guide
(checking), LowEndBox RSS (VPS), awesome-free-ai-coding.
Outputs deals.json + daily archive HTML deals/YYYY-MM-DD.html, pushed to
Huawei /var/www/html/ via push_deals.sh (scp).
NOTE: TLD-List blocks datacenter IPs (403) — domain prices not crawled in v1.
"""
import json, re, sys, datetime, os, urllib.parse
import requests
from bs4 import BeautifulSoup
import xml.etree.ElementTree as ET

OUT = "/opt/deals/deals.json"
WEB_OUT = None  # pushed to Huawei by push_deals.sh
ARCHIVE_DIR = "/opt/deals/deals"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}

def _radar_build_item(title, nodes):
    """Build one 今日羊毛 item from its h3 title + content nodes. Extracts structured fields + first link."""
    raw = "\n".join(n.get_text("\n", strip=True) for n in nodes)
    raw = raw.replace("\n：", "：").replace("\n:", ":")
    raw = re.sub(r"\n{2,}", "\n", raw).strip()
    link = ""
    anchor_texts = []
    for n in nodes:
        for a in n.find_all("a", href=True):
            t = a.get_text(" ", strip=True)
            if t:
                anchor_texts.append(t)
            if not link and a["href"].startswith("http"):
                link = a["href"]
    def field(label, stops):
        if stops:
            pat = re.escape(label) + r"[:：]\s*(.*?)(?=" + "|".join(re.escape(x) + r"[:：]" for x in stops) + r"|\Z)"
        else:
            pat = re.escape(label) + r"[:：]\s*(.*)"
        m = re.search(pat, raw, re.S)
        return m.group(1).strip().replace("\n", " ") if m else ""
    def clean(x):
        x = re.sub(r"\[[^\]]+\]\([^)]+\)", "", x)
        for t in anchor_texts:
            x = x.replace(t, "")
        return re.sub(r"\s+", " ", x).strip()
    summary = clean(field("一句话", ["怎么薅", "有效期", "适合谁"]))
    how = clean(field("怎么薅", ["有效期", "适合谁"]))
    validity = clean(field("有效期", ["适合谁"]))
    who = clean(field("适合谁", []))
    return {"title": title, "desc": summary or clean(raw[:200]),
            "summary": summary, "how": how, "validity": validity, "who": who, "url": link}

def _radar_fallback(text, url):
    """Old text-based extraction, kept as fallback if the HTML structure changes."""
    m = re.search(r"今日羊毛(.*?)(?=\n## |\Z)", text, re.S)
    if not m:
        return []
    sec = m.group(1)
    items = []
    for part in re.split(r"\n###\s+", sec):
        part = part.strip()
        if not part or len(part) < 5:
            continue
        lines = [l.strip() for l in part.split("\n") if l.strip()]
        title = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", lines[0])
        desc = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", " ".join(lines[1:3])[:200])
        lm = re.search(r"\((https?://[^)\s]+)\)", part)
        items.append({"title": title, "desc": desc, "summary": desc, "how": "", "validity": "", "who": "", "url": lm.group(1) if lm else ""})
    return items

def fetch_radar(date):
    """Fetch 今日羊毛 from radar.zsyvoid.com daily page for given date (datetime.date)."""
    url = "https://radar.zsyvoid.com/daily/posts/%s-daily.html" % date.strftime("%Y-%m-%d")
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return None, url
        soup = BeautifulSoup(r.text, "html.parser")
        sec_h = None
        for h in soup.find_all(["h1", "h2"]):
            if "今日羊毛" in h.get_text():
                sec_h = h
                break
        if sec_h is None:
            return _radar_fallback(soup.get_text("\n"), url), url
        items = []
        cur_title = None
        cur_nodes = []
        def flush():
            nonlocal cur_title, cur_nodes
            if cur_title and cur_nodes:
                it = _radar_build_item(cur_title, cur_nodes)
                if it.get("summary"):
                    items.append(it)
            cur_title, cur_nodes = None, []
        for el in sec_h.find_all_next():
            if el.name in ("h1", "h2"):
                break
            if el.name == "h3":
                flush()
                cur_title = el.get_text(" ", strip=True)
                cur_nodes = []
            elif cur_title is not None and (el.name in ("p", "ul", "ol") or (el.name == "div" and not el.find(["p", "ul", "ol"]))):
                cur_nodes.append(el)
        flush()
        if not items:
            return _radar_fallback(soup.get_text("\n"), url), url
        return items, url
    except Exception as e:
        print("radar error:", e, file=sys.stderr)
        return None, url

def fetch_welfare_hub():
    """Fetch ai-welfare-hub sites.json (free AI credit sites)."""
    url = "https://raw.githubusercontent.com/wynx1123/ai-welfare-hub/main/data/sites.json"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        data = r.json()
        sites = data if isinstance(data, list) else data.get("sites", [])
        out = []
        for s in sites:
            if not isinstance(s, dict):
                continue
            name = s.get("name") or s.get("title") or ""
            if not name:
                continue
            url2 = s.get("signupUrl") or s.get("url") or ""
            if url2:
                u = urllib.parse.urlparse(url2)
                q = urllib.parse.parse_qs(u.query)
                for k in ("aff", "ref", "code", "invite", "invitation"):
                    q.pop(k, None)
                url2 = urllib.parse.urlunparse(u._replace(query=urllib.parse.urlencode(q, doseq=True)))
            credits = s.get("credits") or {}
            bits = []
            if credits.get("signup"):
                bits.append("注册送 %s" % credits["signup"])
            if credits.get("dailyCheckin"):
                bits.append("每日签到 %s" % credits["dailyCheckin"])
            if credits.get("invite"):
                bits.append("邀请 %s" % credits["invite"])
            out.append({"name": name, "url": url2,
                        "desc": "；".join(bits) if bits else (s.get("desc") or ""),
                        "status": s.get("status", "")})
        return out
    except Exception as e:
        print("welfare-hub error:", e, file=sys.stderr)
        return []

def fetch_openrouter_free():
    """Fetch OpenRouter free models (pricing prompt==0 and completion==0)."""
    url = "https://openrouter.ai/api/v1/models"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        data = r.json().get("data", [])
        out = []
        for m in data:
            p = m.get("pricing") or {}
            if str(p.get("prompt")) == "0" and str(p.get("completion")) == "0":
                out.append({"id": m.get("id", ""), "name": m.get("name", "") or m.get("id", "")})
        return out[:60]
    except Exception as e:
        print("openrouter error:", e, file=sys.stderr)
        return []

AI_KW = ("ai", "chatgpt", "claude", "gemini", "cursor", "copilot", "编程", "学生", "模型", "api", "openai", "deepseek", "kimi", "豆包", "通义", "免费额度", "订阅")

def fetch_acmefree():
    """AcmeFree homepage articles -> (ai_deals, freebies)."""
    url = "https://www.acmefree.com/"
    ai_deals, freebies = [], []
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return ai_deals, freebies
        soup = BeautifulSoup(r.text, "html.parser")
        seen = set()
        for a in soup.find_all("a", href=True):
            href = a["href"]
            if not href.startswith("/posts/"):
                continue
            title = a.get_text(" ", strip=True)
            if not title or len(title) < 6:
                continue
            if any(k in title for k in ("总表", "避坑表", "对照表", "汇总表")):
                continue
            full = "https://www.acmefree.com" + href
            if full in seen:
                continue
            seen.add(full)
            item = {"title": title, "url": full}
            low = title.lower()
            if any(k in low for k in AI_KW):
                ai_deals.append(item)
            else:
                freebies.append(item)
        return ai_deals[:12], freebies[:12]
    except Exception as e:
        print("acmefree error:", e, file=sys.stderr)
        return ai_deals, freebies

def fetch_esim():
    """eSIM Planet promos table -> [{provider, code, discount, note}]."""
    url = "https://esimplanet.io/en/promos"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out = []
        for tr in soup.find_all("tr")[1:]:
            cells = [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"])]
            if len(cells) < 3:
                continue
            out.append({"provider": cells[0], "code": cells[1], "discount": cells[2],
                        "note": cells[4] if len(cells) > 4 else ""})
        return out[:20]
    except Exception as e:
        print("esim error:", e, file=sys.stderr)
        return []

def fetch_bank():
    """US Credit Card Guide checking-accounts category -> [{title, url}]."""
    url = "https://www.uscreditcardguide.com/category/checking-accounts-en/"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out, seen = [], set()
        for art in soup.find_all("article"):
            h = art.find(["h1", "h2", "h3"])
            a = art.find("a", href=True)
            if not h or not a:
                continue
            title = h.get_text(" ", strip=True)
            link = a["href"]
            if not title or link in seen:
                continue
            seen.add(link)
            out.append({"title": title, "url": link})
        return out[:10]
    except Exception as e:
        print("bank error:", e, file=sys.stderr)
        return []

VPS_RE = re.compile(r"\$|vps|kvm|\d+\s?gb|dedicated|server|deal|offer|/ ?year|/ ?mo", re.I)

def fetch_vps():
    """LowEndBox RSS, keyword-filtered -> [{title, url, date}]."""
    url = "https://lowendbox.com/feed/"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        root = ET.fromstring(r.text)
        out = []
        for it in root.findall(".//item"):
            title = (it.findtext("title") or "").strip()
            link = (it.findtext("link") or "").strip()
            pub = (it.findtext("pubDate") or "").strip()
            if not title or not VPS_RE.search(title):
                continue
            out.append({"title": title, "url": link, "date": pub[:16]})
        return out[:10]
    except Exception as e:
        print("vps error:", e, file=sys.stderr)
        return []

def fetch_free_ai_coding():
    """awesome-free-ai-coding README list -> [{name, url, desc}]."""
    url = "https://raw.githubusercontent.com/mvalentsev/awesome-free-ai-coding/main/README.md"
    try:
        r = requests.get(url, headers=UA, timeout=20)
        if r.status_code != 200:
            return []
        out = []
        for line in r.text.splitlines():
            m = re.match(r"\s*-\s*\[([^\]]+)\]\((https?://[^)]+)\)\s*[-–—]?\s*(.*)", line)
            if m:
                out.append({"name": m.group(1).strip().strip("*").strip(), "url": m.group(2).strip(),
                            "desc": m.group(3).strip()[:120]})
        return out[:12]
    except Exception as e:
        print("free-ai-coding error:", e, file=sys.stderr)
        return []

def fetch_llm_latency():
    """LLM Latency free LLM API table -> [{name, url, desc}]."""
    url = "https://llmlatency.dev/free-llm-api"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out = []
        for tr in soup.find_all("tr"):
            if tr.find("th"):
                continue
            cells = [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"])]
            if len(cells) < 2:
                continue
            a = tr.find("a", href=True)
            link = a["href"] if a else ""
            if link and not link.startswith("http"):
                link = urllib.parse.urljoin(url, link)
            out.append({"name": cells[0], "url": link, "desc": "；".join(cells[1:])[:150]})
        return out[:30]
    except Exception as e:
        print("llm-latency error:", e, file=sys.stderr)
        return []

def fetch_free_ai_bible():
    """Free AI Bible README markdown tables -> [{name, url, desc}]."""
    url = "https://raw.githubusercontent.com/abbosaliboev/free-ai-bible/main/README.md"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        out = []
        for line in r.text.splitlines():
            m = re.match(r"\s*\|\s*\[([^\]]+)\]\((https?://[^)]+)\)\s*\|\s*([^|]*)\|", line)
            if m:
                out.append({"name": m.group(1).strip().strip("*").strip(), "url": m.group(2).strip(),
                            "desc": m.group(3).strip()[:120]})
        return out[:30]
    except Exception as e:
        print("free-ai-bible error:", e, file=sys.stderr)
        return []

def fetch_lowendtalk():
    """LowEndTalk Offers RSS -> [{title, url, date}]."""
    url = "https://lowendtalk.com/categories/offers/feed.rss"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        root = ET.fromstring(r.text)
        out = []
        for it in root.findall(".//item"):
            title = (it.findtext("title") or "").strip()
            link = (it.findtext("link") or "").strip()
            pub = (it.findtext("pubDate") or "").strip()
            if title and link:
                out.append({"title": title, "url": link, "date": pub[:16]})
        return out[:15]
    except Exception as e:
        print("lowendtalk error:", e, file=sys.stderr)
        return []

def fetch_slickdeals():
    """Slickdeals frontpage hot deals -> [{title, url}] (US deals incl. Black Friday)."""
    url = "https://slickdeals.net/"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out, seen = [], set()
        for a in soup.find_all("a", href=True):
            href = a["href"]
            if "/f/" not in href:
                continue
            title = a.get_text(" ", strip=True)
            if not title or len(title) < 15:
                continue
            full = href if href.startswith("http") else urllib.parse.urljoin(url, href)
            full = full.split("?")[0]
            if full in seen:
                continue
            seen.add(full)
            out.append({"title": title, "url": full})
            if len(out) >= 12:
                break
        return out
    except Exception as e:
        print("slickdeals error:", e, file=sys.stderr)
        return []

def fetch_tldhub():
    """TLDHub coupons table -> [{title, url, desc}] (registrar + register price + promo code)."""
    url = "https://tldhub.com/coupons"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out = []
        for tr in soup.find_all("tr"):
            if tr.find("th"):
                continue
            cells = tr.find_all("td")
            if len(cells) < 3:
                continue
            reg = cells[1].get_text(" ", strip=True)
            reg_price = cells[2].get_text(" ", strip=True)
            if not reg:
                continue
            a = cells[1].find("a", href=True)
            link = urllib.parse.urljoin(url, a["href"]) if a else url
            m = re.search(r"\$[\d.]+", reg_price)
            price = m.group(0) if m else reg_price[:20]
            codes = re.findall(r"\b[A-Z0-9]{4,20}\b", reg_price)
            code = codes[0] if codes else ""
            title = "%s 注册 %s" % (reg, price)
            if code:
                title += "（优惠码 %s）" % code
            desc = ""
            if len(cells) > 3:
                rm = re.search(r"\$[\d.]+", cells[3].get_text(" ", strip=True))
                if rm:
                    desc = "续费 %s" % rm.group(0)
            out.append({"title": title, "url": link, "desc": desc})
        return out[:20]
    except Exception as e:
        print("tldhub error:", e, file=sys.stderr)
        return []

        soup = BeautifulSoup(r.text, "html.parser")
        out, seen = [], set()
        for a in soup.find_all("a", href=True):
            href = a["href"]
            title = a.get_text(" ", strip=True)
            if not title or len(title) < 4:
                continue
            low = title.lower()
            if "coupon" in low or "code" in low or "promo" in low or "/coupons/" in href:
                full = href if href.startswith("http") else urllib.parse.urljoin(url, href)
                if full not in seen:
                    seen.add(full)
                    out.append({"title": title, "url": full, "desc": ""})
        return out[:20]
    except Exception as e:
        print("tldhub error:", e, file=sys.stderr)
        return []

def fetch_benefits_city():
    """Benefits City bonuses JSON -> [{title, url, desc}]."""
    url = "https://www.aiagentscity.com/benefits/api/bonuses.json"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        data = r.json()
        items = data if isinstance(data, list) else data.get("bonuses", data.get("items", []))
        out = []
        for b in items:
            if not isinstance(b, dict):
                continue
            bank = b.get("bank_or_issuer") or b.get("bank") or ""
            prod = b.get("product_name") or b.get("product") or ""
            amt = b.get("bonus_amount_usd") or b.get("bonus_points") or b.get("bonus") or ""
            req = b.get("requirements") or ""
            link = b.get("source_url") or b.get("url") or ""
            title = ("%s %s: %s" % (bank, prod, amt)).strip() if amt else ("%s %s" % (bank, prod)).strip()
            if not title:
                continue
            out.append({"title": title, "url": link, "desc": str(req)[:150] if req else ""})
        return out[:20]
    except Exception as e:
        print("benefits-city error:", e, file=sys.stderr)
        return []

def fetch_doctorofcredit():
    """Doctor of Credit RSS, keyword-filtered -> [{title, url, date}]."""
    url = "https://www.doctorofcredit.com/feed/"
    KW = ("bonus", "checking", "savings", "credit card", "brokerage", "bank")
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        root = ET.fromstring(r.text)
        out = []
        for it in root.findall(".//item"):
            title = (it.findtext("title") or "").strip()
            link = (it.findtext("link") or "").strip()
            pub = (it.findtext("pubDate") or "").strip()
            if not title or not link:
                continue
            if not any(k in title.lower() for k in KW):
                continue
            out.append({"title": title, "url": link, "date": pub[:16]})
        return out[:12]
    except Exception as e:
        print("doctorofcredit error:", e, file=sys.stderr)
        return []

def fetch_best_referral():
    """Best Referral Links table -> [{name, url, desc}] (virtual cards / fintech)."""
    url = "https://bestreferrallinks.com/best-referral-codes-2026"
    try:
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        out = []
        for tr in soup.find_all("tr"):
            if tr.find("th"):
                continue
            cells = [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"])]
            if len(cells) < 2:
                continue
            a = tr.find("a", href=True)
            link = a["href"] if a else ""
            if link and not link.startswith("http"):
                link = urllib.parse.urljoin(url, link)
            out.append({"name": cells[0], "url": link, "desc": "；".join(cells[1:])[:150]})
        return out[:20]
    except Exception as e:
        print("best-referral error:", e, file=sys.stderr)
        return []

def render_archive(result):
    """Render the full daily archive HTML page."""
    d = result["date"]
    def esc(s):
        return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    secs = []
    def link_list(items, fmt):
        if not items:
            return "<p style='color:#888'>今日暂无更新。</p>"
        return "<ul>" + "".join("<li>%s</li>" % fmt(it) for it in items) + "</ul>"
    def daily_card(it):
        t = esc(it.get("title"))
        link = esc(it.get("url") or "")
        h = "<article style='border:1.5px solid #ddd;border-radius:14px;padding:14px 16px;margin:12px 0;background:#fff'>"
        h += "<h3 style='margin:0;font-size:16px;line-height:1.45'>%s</h3>" % (("<a href='%s' target='_blank' rel='noopener' style='color:#222;text-decoration:none'>%s</a>" % (link, t)) if link else t)
        sm = it.get("summary") or it.get("desc", "")
        if sm:
            h += "<p style='margin:8px 0 0;font-size:14px;line-height:1.65'>%s</p>" % esc(sm)
        if it.get("how"):
            h += "<p style='margin:8px 0 0;font-size:13.5px;line-height:1.6'><b>怎么薅：</b>%s</p>" % esc(it["how"])
        meta = ""
        if it.get("validity"):
            meta += "⏰ " + esc(it["validity"])
        if it.get("who"):
            meta += ("　" if meta else "") + "👥 " + esc(it["who"])
        if meta:
            h += "<p style='margin:8px 0 0;font-size:13px;color:#666;line-height:1.6'>%s</p>" % meta
        if link:
            h += "<p style='margin:10px 0 0'><a href='%s' target='_blank' rel='noopener' style='display:inline-block;background:#0a6b3f;color:#fff;font-weight:800;font-size:13.5px;padding:8px 16px;border-radius:999px;text-decoration:none'>查看详情 →</a></p>" % link
        h += "</article>"
        return h
    secs.append(("daily", "<h2>📰 今日羊毛</h2>", "".join(daily_card(it) for it in result["daily"]) if result["daily"] else "<p style='color:#888'>今日暂无更新。</p>"))
    secs.append(("ai", "<h2>🤖 AI 打折</h2>", link_list(result["ai_deals"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title"))))))
    secs.append(("freebies", "<h2>🎁 免费活动</h2>", link_list(result["freebies"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title"))))))
    secs.append(("esim", "<h2>📱 eSIM 优惠码</h2>", link_list(result["esim"],
        lambda it: "<b>%s</b> <code>%s</code> %s — %s" % (esc(it.get("provider")), esc(it.get("code")), esc(it.get("discount")), esc(it.get("note", ""))[:100]))))
    secs.append(("bank", "<h2>💳 海外银行卡开户奖励</h2>", link_list(result["bank"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title"))))))
    secs.append(("cards", "<h2>💳 信用卡/虚拟卡奖励</h2>", link_list(result.get("cards", []),
        lambda it: ("<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title")))) + ((" — " + esc(it.get("desc", ""))) if it.get("desc") else ""))))
    secs.append(("vps", "<h2>🖥️ VPS 优惠</h2>", link_list(result["vps"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a> <small>%s</small>" % (esc(it.get("url")), esc(it.get("title")), esc(it.get("date", ""))))))
    secs.append(("blackfriday", "<h2>🛒 美国黑五特惠</h2>", link_list(result.get("blackfriday", []),
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title"))))))
    secs.append(("domains", "<h2>🌐 域名优惠</h2>", link_list(result.get("domains", []),
        lambda it: ("<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url")), esc(it.get("title")))) + ((" — " + esc(it.get("desc", ""))) if it.get("desc") else ""))))
    secs.append(("sites", "<h2>🆓 免费 AI 额度</h2>", link_list(result["sites"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a> — %s" % (esc(it.get("url") or "#"), esc(it.get("name")), esc(it.get("desc", ""))))))
    secs.append(("coding", "<h2>🆓 免费 AI 编程</h2>", link_list(result["free_ai_coding"],
        lambda it: "<a href='%s' target='_blank' rel='noopener'>%s</a> — %s" % (esc(it.get("url")), esc(it.get("name")), esc(it.get("desc", ""))))))
    secs.append(("free_llm", "<h2>🆓 免费 LLM API</h2>", link_list(result.get("free_llm", []),
        lambda it: ("<a href='%s' target='_blank' rel='noopener'>%s</a>" % (esc(it.get("url") or "#"), esc(it.get("name")))) + ((" — " + esc(it.get("desc", ""))) if it.get("desc") else ""))))
    if result["free_models"]:
        secs.append(("models", "<h2>🤖 OpenRouter 免费模型（%d 个）</h2>" % len(result["free_models"]),
            "<p>" + "、".join(esc(m.get("name") or m.get("id")) for m in result["free_models"][:40]) + "</p>"))
    body = "".join("<section id='%s'>%s%s</section>" % (i, h, c) for i, h, c in secs)
    return ("<!DOCTYPE html><html lang='zh-CN'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<title>%s 福利汇总 | AI福利社</title>"
        "<style>body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;max-width:760px;margin:0 auto;padding:20px 16px;color:#222;line-height:1.7}h1{font-size:22px}h2{font-size:18px;margin-top:28px;border-bottom:1px solid #eee;padding-bottom:6px}li{margin:6px 0}a{color:#0a6b3f;text-decoration:none}code{background:#f2f2f2;padding:1px 6px;border-radius:4px}small{color:#888}.back{color:#888;font-size:14px}</style>"
        "</head><body><p class='back'><a href='/'>← 回 AI福利社首页</a></p><h1>📰 %s 福利汇总</h1><p style='color:#888'>每天更新 · AI 打折 / eSIM / 银行卡 / VPS / 免费活动</p>%s"
        "<p class='back' style='margin-top:32px'><a href='/'>← 回首页</a></p></body></html>") % (d, d, body)


def render_index():
    """Archive hub: /deals/index.html listing every daily archive, newest first."""
    import glob
    files = sorted(glob.glob(os.path.join(ARCHIVE_DIR, "????-??-??.html")), reverse=True)
    items = "".join(
        "<li><a href='/deals/%s'>%s 福利汇总</a></li>" % (os.path.basename(f), os.path.basename(f)[:-5])
        for f in files)
    html = ("<!DOCTYPE html><html lang='zh-CN'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<title>往期福利汇总 | AI福利社</title>"
        "<style>body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;max-width:760px;margin:0 auto;padding:20px 16px;color:#222;line-height:1.7}h1{font-size:22px}li{margin:8px 0}a{color:#0a6b3f;text-decoration:none}.back{color:#888;font-size:14px}</style>"
        "</head><body><p class='back'><a href='/'>&larr; 回 AI福利社首页</a></p>"
        "<h1>📰 往期福利汇总</h1><p style='color:#888'>每天更新一期，点日期查看当天的 AI 打折 / eSIM / 银行卡 / VPS / 免费活动。</p>"
        "<ul>%s</ul></body></html>") % items
    with open(os.path.join(ARCHIVE_DIR, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("index: %d days" % len(files))

def main():
    today = datetime.date.today()
    daily, src = fetch_radar(today)
    if daily is None:
        daily, src = fetch_radar(today - datetime.timedelta(days=1))
    if daily is None:
        daily = []
    ai_deals, freebies = fetch_acmefree()
    result = {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "date": today.isoformat(),
        "source": src,
        "daily": daily or [],
        "ai_deals": ai_deals,
        "freebies": freebies,
        "esim": fetch_esim(),
        "bank": fetch_bank(),
        "vps": fetch_vps() + fetch_lowendtalk(),
        "sites": fetch_welfare_hub(),
        "free_ai_coding": fetch_free_ai_coding(),
        "free_models": fetch_openrouter_free(),
        "free_llm": fetch_llm_latency() + fetch_free_ai_bible(),
        "domains": fetch_tldhub(),
        "cards": fetch_benefits_city() + fetch_doctorofcredit() + fetch_best_referral(),
        "blackfriday": fetch_slickdeals(),
    }
    # Guard (added 2026-11-28): on 2026-11-27 Altare lost network, every source
    # returned empty, and the crawler overwrote deals.json + archive with an
    # empty file that was then pushed live. Never overwrite on a total-empty run.
    total = sum(len(result[k]) for k in ("daily", "ai_deals", "freebies", "esim",
        "bank", "vps", "sites", "free_ai_coding", "free_models", "free_llm",
        "domains", "cards", "blackfriday"))
    if total == 0:
        print("ERROR: all sources returned empty — refusing to overwrite %s (previous file kept)" % OUT, file=sys.stderr)
        sys.exit(1)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    os.makedirs(ARCHIVE_DIR, exist_ok=True)
    arch = os.path.join(ARCHIVE_DIR, "%s.html" % today.isoformat())
    with open(arch, "w", encoding="utf-8") as f:
        f.write(render_archive(result))
    # index.html rebuilt on Huawei by push_deals.sh
    print("daily=%d ai=%d freebies=%d esim=%d bank=%d vps=%d sites=%d coding=%d models=%d llm=%d domains=%d cards=%d bf=%d -> %s + %s" % (
        len(result["daily"]), len(result["ai_deals"]), len(result["freebies"]),
        len(result["esim"]), len(result["bank"]), len(result["vps"]),
        len(result["sites"]), len(result["free_ai_coding"]), len(result["free_models"]),
        len(result["free_llm"]), len(result["domains"]), len(result["cards"]),
        len(result["blackfriday"]),
        OUT, arch))

if __name__ == "__main__":
    main()
