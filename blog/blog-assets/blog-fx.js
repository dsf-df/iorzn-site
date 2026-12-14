/* blog-fx.js — 2026-12-13 轻量动效与阅读体验增强（无依赖）
   进度条 / 滚动入场 / 星光画布 / 回到顶部 / 水波+点击星光 / Markdown 渲染 / 代码复制 / 首页 Hero */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $(id) { return doc.getElementById(id); }
  function raf(fn) { return (window.requestAnimationFrame || setTimeout)(fn); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ================= Markdown 渲染（覆盖原来只会分段的 renderBody） ================= */
  function inline(src) {
    var stash = [];
    var s = esc(src);
    s = s.replace(/`([^`\n]+)`/g, function (m, c) { stash.push("<code>" + c + "</code>"); return "\u0000" + (stash.length - 1) + "\u0000"; });
    s = s.replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g, function (m, a, u) { stash.push('<img src="' + u + '" alt="' + a + '" loading="lazy">'); return "\u0000" + (stash.length - 1) + "\u0000"; });
    s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, function (m, t, u) {
      var dl = /\.apk(\?|$)/i.test(u) ? " download" : "";
      var h = '<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + t + "</a>";
      stash.push(h); return "\u0000" + (stash.length - 1) + "\u0000";
    });
    s = s.replace(/(^|[\s>（(])(https?:\/\/[^\s<，。；：！？、）)】》」』"]+)/g, function (m, pre, u) {
      var dl = /\.apk(\?|$)/i.test(u) ? " download" : "";
      return pre + '<a href="' + u + '" target="_blank" rel="noopener"' + dl + ">" + u + "</a>";
    });
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
    for (var k = 0; k < 2; k++) s = s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return stash[+i]; });
    return s;
  }
  function mdRender(text) {
    var lines = String(text || "").replace(/\r/g, "").split("\n"), out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push("<p>" + para.map(inline).join("<br>") + "</p>"); para = []; } }
    while (i < lines.length) {
      var ln = lines[i], t = ln.trim(), m;
      if (/^```/.test(t)) {
        flush(); var buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) { buf.push(lines[i]); i++; }
        i++; out.push("<pre><code>" + esc(buf.join("\n")) + "</code></pre>"); continue;
      }
      if (!t) { flush(); i++; continue; }
      if ((m = t.match(/^(#{1,6})\s+(.+)$/))) { flush(); out.push("<h" + (m[1].length >= 3 ? 4 : 3) + ">" + inline(m[2]) + "</h" + (m[1].length >= 3 ? 4 : 3) + ">"); i++; continue; }
      if (/^(-{3,}|\*{3,})$/.test(t)) { flush(); out.push("<hr>"); i++; continue; }
      if (/^>\s?/.test(t)) {
        flush(); var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) { q.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
        out.push("<blockquote><p>" + q.map(inline).join("<br>") + "</p></blockquote>"); continue;
      }
      if (/^[-*]\s+/.test(t) || /^\d+[.、)]\s+/.test(t)) {
        flush(); var ord = /^\d/.test(t), items = [];
        while (i < lines.length && (ord ? /^\d+[.、)]\s+/.test(lines[i].trim()) : /^[-*]\s+/.test(lines[i].trim()))) {
          items.push(inline(lines[i].trim().replace(ord ? /^\d+[.、)]\s+/ : /^[-*]\s+/, ""))); i++;
        }
        out.push("<" + (ord ? "ol" : "ul") + "><li>" + items.join("</li><li>") + "</li></" + (ord ? "ol" : "ul") + ">"); continue;
      }
      para.push(t); i++;
    }
    flush();
    return out.join("");
  }
  window.renderBody = mdRender;   /* 阅读页 renderReader 里按全局名调用 */
  window.__fxMd = mdRender;

  /* ================= 氛围层 DOM ================= */
  function mount() {
    if ($("fx-progress")) return;
    var bar = doc.createElement("div"); bar.id = "fx-progress"; bar.className = "idle"; doc.body.appendChild(bar);
    var orbs = doc.createElement("div"); orbs.className = "fx-orbs"; orbs.setAttribute("aria-hidden", "true"); orbs.innerHTML = "<i></i><i></i><i></i>"; doc.body.insertBefore(orbs, doc.body.firstChild);
    var top = doc.createElement("button"); top.id = "fx-top"; top.type = "button"; top.setAttribute("aria-label", "回到顶部");
    top.innerHTML = '<svg class="ring" viewBox="0 0 46 46" aria-hidden="true"><defs><linearGradient id="fx-top-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5484d"/><stop offset=".5" stop-color="#ff8a4c"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><circle class="bg" cx="23" cy="23" r="20"/><circle class="fg" cx="23" cy="23" r="20"/></svg><span class="arr">↑</span>';
    doc.body.appendChild(top);
    top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  }

  /* ================= 滚动进度 + 回到顶部 ================= */
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    raf(function () {
      ticking = false;
      var max = Math.max(1, root.scrollHeight - window.innerHeight), y = window.pageYOffset || root.scrollTop || 0, r = Math.min(1, y / max);
      var bar = $("fx-progress"); if (bar) { bar.style.transform = "scaleX(" + r.toFixed(4) + ")"; bar.classList.toggle("idle", y < 4); }
      var top = $("fx-top"); if (top) { top.classList.toggle("show", y > 480); var fg = top.querySelector(".fg"); if (fg) fg.style.strokeDashoffset = String(126 * (1 - r)); }
    });
  }

  /* ================= 滚动入场（IntersectionObserver） ================= */
  var io = null, SEL = ".card, .stat, .side-card, h2.sec-title, .comment, .gb-form, .fx-hero, .empty, .reader h2, .reader .body > *";
  function reveal(scope) {
    if (reduce || !("IntersectionObserver" in window)) return;
    if (!io) io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; io.unobserve(el);
        el.classList.add("in");
        setTimeout(function () { el.classList.remove("fx-reveal", "in"); el.style.removeProperty("--d"); }, 1000);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
    var list = (scope || doc).querySelectorAll(SEL), n = 0;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.__fx) continue; el.__fx = 1;
      var rc = el.getBoundingClientRect();
      el.classList.add("fx-reveal");
      el.style.setProperty("--d", (rc.top < window.innerHeight ? Math.min(n++, 8) * 60 : 0) + "ms");
      io.observe(el);
    }
  }

  /* ================= 星光画布（低透明度，尊重 reduced-motion，标签页隐藏时暂停） ================= */
  function startStars() {
    if (reduce) return;
    var cv = doc.createElement("canvas"); cv.id = "fx-canvas"; cv.setAttribute("aria-hidden", "true"); doc.body.insertBefore(cv, doc.body.firstChild);
    var ctx = cv.getContext("2d"); if (!ctx) return;
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), P = [], run = true, mx = -999, my = -999;
    function size() { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function seed() {
      var n = Math.round(Math.min(70, Math.max(26, W * H / 26000)));
      P = [];
      for (var i = 0; i < n; i++) P.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .4, vx: (Math.random() - .5) * .12, vy: -(Math.random() * .22 + .04), tw: Math.random() * 6.28, ts: Math.random() * .02 + .008, h: Math.random() < .25 ? 1 : 0 });
    }
    size(); seed();
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { size(); seed(); }, 200); });
    window.addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
    doc.addEventListener("visibilitychange", function () { run = !doc.hidden; if (run) loop(); });
    function loop() {
      if (!run) return;
      var dark = root.getAttribute("data-theme") === "dark";
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        p.x += p.vx; p.y += p.vy; p.tw += p.ts;
        var dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 14400) { var f = (1 - d2 / 14400) * .6; p.x += dx * f * .02; p.y += dy * f * .02; }
        if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
        if (p.x < -6) p.x = W + 6; else if (p.x > W + 6) p.x = -6;
        var a = (.35 + .35 * Math.sin(p.tw)) * (dark ? .9 : .65);
        ctx.beginPath();
        ctx.fillStyle = p.h ? "rgba(255,150,90," + a + ")" : (dark ? "rgba(190,205,255," + a + ")" : "rgba(229,72,77," + (a * .7) + ")");
        ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
        if (p.r > 1.5) { ctx.fillStyle = dark ? "rgba(190,205,255," + (a * .18) + ")" : "rgba(229,72,77," + (a * .12) + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.4, 0, 6.2832); ctx.fill(); }
      }
      raf(loop);
    }
    loop();
  }

  /* ================= 水波 + 点击星光 ================= */
  function sparkle(x, y) {
    if (reduce || !doc.body.animate) return;
    var glyphs = ["✦", "✧", "★", "·", "✨"], cols = ["#e5484d", "#ff8a4c", "#8b5cf6", "#ffc857", "#4cc9f0"];
    for (var i = 0; i < 7; i++) {
      var s = doc.createElement("span"); s.className = "fx-spark"; s.textContent = glyphs[(Math.random() * glyphs.length) | 0]; s.style.color = cols[(Math.random() * cols.length) | 0];
      s.style.fontSize = (10 + Math.random() * 10) + "px"; doc.body.appendChild(s);
      var ang = Math.random() * 6.283, dist = 26 + Math.random() * 38, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 10;
      var an = s.animate([{ transform: "translate(" + x + "px," + y + "px) scale(.4) rotate(0)", opacity: 1 }, { transform: "translate(" + (x + dx) + "px," + (y + dy) + "px) scale(1) rotate(" + ((Math.random() * 240 - 120) | 0) + "deg)", opacity: 0 }], { duration: 650 + Math.random() * 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      an.onfinish = (function (el) { return function () { el.remove(); }; })(s);
    }
  }
  function ripple(el, e) {
    if (reduce) return;
    var cs = getComputedStyle(el); if (cs.position === "static") el.style.position = "relative"; el.style.overflow = "hidden";
    var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = doc.createElement("span");
    s.className = "fx-ripple"; s.style.width = s.style.height = d + "px"; s.style.left = (e.clientX - r.left - d / 2) + "px"; s.style.top = (e.clientY - r.top - d / 2) + "px";
    el.appendChild(s); setTimeout(function () { s.remove(); }, 650);
  }
  doc.addEventListener("pointerdown", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest("input, textarea, select, audio, .music, #mascot")) return;
    var rb = t.closest(".btn, .chip, .side-tag, nav.tabs button, .stat");
    if (rb) ripple(rb, e);
    if (e.pointerType !== "touch" || t.closest("button, a")) sparkle(e.clientX, e.clientY);
  }, { passive: true });
  /* 卡片光斑跟随鼠标 */
  doc.addEventListener("pointermove", function (e) {
    var c = e.target && e.target.closest && e.target.closest(".card"); if (!c) return;
    var r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  /* ================= 首页 Hero ================= */
  function hero() {
    var home = $("view-home"), stats = $("home-stats"); if (!home || !stats || $("fx-hero")) return;
    var h = doc.createElement("section"); h.id = "fx-hero"; h.className = "fx-hero";
    h.innerHTML = '<p class="fx-kicker">Hello · iorzn blog</p><h2>从零开始学习，<br>把每一次折腾写成 <span class="fx-type" id="fx-type">建站</span></h2>' +
      '<p class="fx-sub">记录建站、VPS、eSIM 实测、免费资源与羊毛，以及一路踩过的坑。写给自己，也写给同样在摸索的你。</p>' +
      '<div class="fx-hero-actions"><button class="btn solid" type="button" id="fx-latest">阅读最新文章</button><button class="btn" type="button" data-goto="blog">全部博客</button><button class="btn" type="button" data-goto="guestbook">留个言</button></div>';
    home.insertBefore(h, stats);
    var words = ["建站", "VPS", "eSIM", "免费羊毛", "AI 工具", "新玩法"], wi = 0, ci = 0, del = false, el = $("fx-type");
    if (reduce) { el.textContent = words[0]; }
    else (function tick() {
      var w = words[wi];
      if (!del) { ci++; el.textContent = w.slice(0, ci); if (ci >= w.length) { del = true; return setTimeout(tick, 1600); } }
      else { ci--; el.textContent = w.slice(0, ci) || "\u200b"; if (ci <= 0) { del = false; wi = (wi + 1) % words.length; return setTimeout(tick, 320); } }
      setTimeout(tick, del ? 55 : 120);
    })();
    $("fx-latest").addEventListener("click", function () { var b = doc.querySelector("#home-blog button[data-read]"); if (b) b.click(); });
  }

  /* ================= 阅读页增强：复制代码 / 固定链接 / 阅读时长 ================= */
  function enhanceReader() {
    var body = $("reader-body"), meta = $("reader-meta"); if (!body) return;
    body.querySelectorAll("pre").forEach(function (pre) {
      if (pre.querySelector(".fx-copy")) return;
      var b = doc.createElement("button"); b.type = "button"; b.className = "fx-copy"; b.textContent = "复制";
      b.addEventListener("click", function () {
        var code = pre.querySelector("code"), txt = code ? code.textContent : pre.textContent;
        var done = function () { b.textContent = "已复制 ✓"; setTimeout(function () { b.textContent = "复制"; }, 1600); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done);
        else { var ta = doc.createElement("textarea"); ta.value = txt; doc.body.appendChild(ta); ta.select(); try { doc.execCommand("copy"); } catch (e) {} ta.remove(); done(); }
      });
      pre.appendChild(b);
    });
    if (meta && !meta.querySelector(".fx-perma") && window.ui && ui.reader) {
      var kind = ui.reader.kind === "notes" ? "note" : "blog";
      var mins = Math.max(1, Math.ceil(body.textContent.replace(/\s/g, "").length / 400));
      var rt = doc.createElement("span"); rt.textContent = "约 " + mins + " 分钟阅读"; meta.insertBefore(rt, meta.children[1] || null);
      var a = doc.createElement("a"); a.className = "fx-perma"; a.href = "/posts/" + kind + "-" + ui.reader.id + ".html"; a.textContent = "固定链接 ↗";
      meta.appendChild(a);
    }
  }

  /* ================= 启动 ================= */
  function init() {
    mount(); hero(); startStars(); reveal(doc);
    window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", onScroll); onScroll();
    var mo = new MutationObserver(function (muts) {
      var rb = false;
      for (var i = 0; i < muts.length; i++) { if (muts[i].target && muts[i].target.id === "reader-body") rb = true; }
      raf(function () { reveal(doc.querySelector(".main") || doc); if (rb) enhanceReader(); onScroll(); });
    });
    var main = doc.querySelector(".main") || doc.body; mo.observe(main, { childList: true, subtree: true });
    var side = doc.querySelector(".sidebar"); if (side) mo.observe(side, { childList: true, subtree: true });
    enhanceReader();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
