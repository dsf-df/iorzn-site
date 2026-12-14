#!/usr/bin/env python3
"""Daily free-node aggregator: fetch public sources, dedupe, TCP-test, package."""
import base64, json, os, re, socket, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote
import requests

SOURCES = [
    ("Au1rxx", "https://raw.githubusercontent.com/Au1rxx/free-vpn-subscriptions/main/output/v2ray-base64.txt", "flex"),
    ("FastNodes", "https://raw.githubusercontent.com/rtwo2/FastNodes/main/sub/verified.txt", "flex"),
    ("free18", "https://raw.githubusercontent.com/free18/v2ray/refs/heads/main/v.txt", "flex"),
    ("PulseConfigs", "https://raw.githubusercontent.com/drmikecrypto/PulseConfigs/main/verified/configs_base64.txt", "flex"),
    ("v2raydog", "https://raw.githubusercontent.com/v2raydog-node/free-nodes/main/v2ray.txt", "flex"),
    ("leidahub", "https://leidahub.top/v2ray.txt", "flex"),
    ("barry-far", "https://raw.githubusercontent.com/barry-far/V2ray-Config/HEAD/All_Configs_Sub.txt", "flex"),
    ("Barabama", "https://raw.githubusercontent.com/Barabama/FreeNodes/HEAD/nodes/merged.txt", "flex"),
    ("SoliSpirit-vless", "https://raw.githubusercontent.com/SoliSpirit/v2ray-configs/HEAD/Protocols/vless.txt", "flex"),
    ("SoliSpirit-vmess", "https://raw.githubusercontent.com/SoliSpirit/v2ray-configs/HEAD/Protocols/vmess.txt", "flex"),
    ("SoliSpirit-ss", "https://raw.githubusercontent.com/SoliSpirit/v2ray-configs/HEAD/Protocols/ss.txt", "flex"),
    ("SoliSpirit-trojan", "https://raw.githubusercontent.com/SoliSpirit/v2ray-configs/HEAD/Protocols/trojan.txt", "flex"),
    ("v2rayNG-Config", "https://raw.githubusercontent.com/ALIILAPRO/v2rayNG-Config/HEAD/sub.txt", "flex"),
    ("V2RayAggregator", "https://raw.githubusercontent.com/mahdibland/V2RayAggregator/HEAD/sub/sub_merge.txt", "flex"),
    ("MatinGhanbari", "https://raw.githubusercontent.com/MatinGhanbari/v2ray-configs/HEAD/subscriptions/v2ray/all_sub.txt", "flex"),
    ("V2rayCollector", "https://raw.githubusercontent.com/MhdiTaheri/V2rayCollector/HEAD/sub/mix", "flex"),
    ("get_subscribe", "https://raw.githubusercontent.com/ermaozi/get_subscribe/HEAD/subscribe/v2ray.txt", "flex"),
    ("AutoMerge", "https://raw.githubusercontent.com/chengaopan/AutoMergePublicNodes/HEAD/list.txt", "flex"),
    ("multi-proxy", "https://raw.githubusercontent.com/4n0nymou3/multi-proxy-config-fetcher/HEAD/configs/proxy_configs.txt", "flex"),
    ("SubCrawler", "https://raw.githubusercontent.com/Leon406/SubCrawler/HEAD/sub/share/a11", "flex"),
    ("fly", "https://raw.githubusercontent.com/ts-sf/fly/HEAD/v2", "flex"),
    ("openproxylist", "https://raw.githubusercontent.com/roosterkid/openproxylist/HEAD/V2RAY_RAW.txt", "flex"),
    ("v2rayfree-sub", "https://raw.githubusercontent.com/free-nodes/v2rayfree/main/sub", "flex"),
]
SCHEMES = ("vless://", "vmess://", "trojan://", "ss://", "hysteria2://", "hy2://", "tuic://")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"}

def b64decode_loose(s):
    s = re.sub(r"\s+", "", s)
    s += "=" * (-len(s) % 4)
    try:
        return base64.urlsafe_b64decode(s).decode("utf-8", "ignore")
    except Exception:
        return ""

def fetch_text(url):
    r = requests.get(url, headers=UA, timeout=30)
    r.raise_for_status()
    return r.text

def extract_uris(text):
    return [ln.strip() for ln in text.splitlines() if ln.strip().startswith(SCHEMES)]

def decode_flexible(body):
    """Try plain URIs, then whole-file base64, then per-line base64."""
    uris = extract_uris(body)
    if uris:
        return uris
    uris = extract_uris(b64decode_loose(body))
    if uris:
        return uris
    decoded = "\n".join(b64decode_loose(ln) for ln in body.splitlines() if ln.strip())
    return extract_uris(decoded)

def freenodes_uris(per_source):
    """Homepage (main site) -> latest free-node articles (sub-files) -> sub links."""
    uris = []
    try:
        home = fetch_text("https://freenodes.org/")
        arts, seen = [], set()
        for a in re.findall(r'href="(/free-node/[^"]+\.htm)"', home):
            if a not in seen:
                seen.add(a)
                arts.append(a)
        for a in arts[:2]:
            try:
                page = fetch_text("https://freenodes.org" + a)
                subs = sorted(set(re.findall(r'https://node\.freenodes\.org/uploads/[^\s"\'<>]+\.txt', page)))
                for s in subs:
                    try:
                        sub_uris = decode_flexible(fetch_text(s))
                        per_source[f"freenodes:{s.split('/')[-1]}"] = len(sub_uris)
                        uris.extend(sub_uris)
                        print(f"freenodes {s.split('/')[-1]}: {len(sub_uris)}")
                    except Exception as e:
                        per_source[f"freenodes:{s.split('/')[-1]}"] = 0
                        print(f"freenodes {s}: ERROR {e}", file=sys.stderr)
            except Exception as e:
                print(f"freenodes article {a}: ERROR {e}", file=sys.stderr)
    except Exception as e:
        print(f"freenodes home: ERROR {e}", file=sys.stderr)
    return uris

def nodetoolbox_uris(per_source):
    """Dated file: nodesub.nodetoolbox.net/YYYY/MM/nodetoolbox-YYYYMMDD.txt (try today + yesterday)."""
    uris = []
    now = datetime.now(timezone(timedelta(hours=8)))
    for delta in (0, 1):
        day = now - timedelta(days=delta)
        y, m, d = day.strftime("%Y"), day.strftime("%m"), day.strftime("%Y%m%d")
        url = f"https://nodesub.nodetoolbox.net/{y}/{m}/nodetoolbox-{d}.txt"
        try:
            sub_uris = decode_flexible(fetch_text(url))
            per_source[f"nodetoolbox-{d}"] = len(sub_uris)
            uris.extend(sub_uris)
            print(f"nodetoolbox {d}: {len(sub_uris)}")
        except Exception as e:
            per_source[f"nodetoolbox-{d}"] = 0
            print(f"nodetoolbox {d}: ERROR {e}", file=sys.stderr)
    return uris

def parse_hostport(uri):
    try:
        if uri.startswith("vmess://"):
            raw = b64decode_loose(uri[8:].split("#")[0].split("?")[0])
            d = json.loads(raw)
            return d.get("add"), int(d.get("port"))
        rest = uri.split("://", 1)[1]
        head = rest.split("#")[0].split("/")[0].split("?")[0]
        if "@" not in head:
            dec = b64decode_loose(unquote(head))
            if "@" in dec:
                rest = dec + rest[len(head):]
        m = re.search(r"@([^:/?#\[\]]+|\[[^\]]+\]):(\d+)", rest)
        if m:
            return m.group(1).strip("[]"), int(m.group(2))
    except Exception:
        return None
    return None

def tcp_ok(host, port, timeout=3):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except Exception:
        return False

def main():
    all_uris, per_source = [], {}
    for name, url, kind in SOURCES:
        try:
            body = fetch_text(url)
            uris = decode_flexible(body)
            per_source[name] = len(uris)
            all_uris.extend(uris)
            print(f"{name}: {len(uris)}")
        except Exception as e:
            per_source[name] = 0
            print(f"{name}: ERROR {e}", file=sys.stderr)
    all_uris.extend(freenodes_uris(per_source))
    all_uris.extend(nodetoolbox_uris(per_source))
    seen, uniq = set(), []
    for u in all_uris:
        key = u.split("#")[0]
        if key not in seen:
            seen.add(key)
            uniq.append(u)
    print(f"fetched={len(all_uris)} unique={len(uniq)}")
    parsed = [(u, parse_hostport(u)) for u in uniq]
    testable = [(u, hp) for u, hp in parsed if hp]
    untestable = [u for u, hp in parsed if not hp]
    with ThreadPoolExecutor(max_workers=50) as ex:
        results = list(ex.map(lambda t: tcp_ok(t[1][0], t[1][1]), testable))
    alive = [u for (u, _), ok in zip(testable, results) if ok]
    print(f"testable={len(testable)} alive={len(alive)} untestable={len(untestable)}")
    final = alive + untestable
    # webroot on Azure (nginx serves /var/www/html on port 80)
    outdir = "/var/www/html"
    plain = "\n".join(final) + "\n"
    with open(f"{outdir}/nodes-list.txt", "w") as f:
        f.write(plain)
    with open(f"{outdir}/nodes.txt", "w") as f:
        f.write(base64.b64encode(plain.encode()).decode())
    meta = {"updated_at": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
            "fetched": len(all_uris), "unique": len(uniq),
            "alive": len(alive), "untestable": len(untestable),
            "total": len(final), "sources": per_source}
    with open(f"{outdir}/nodes-meta.json", "w") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(json.dumps(meta, ensure_ascii=False))

if __name__ == "__main__":
    main()
