/* mascot.js v5 — 成熟御姐版亚克力立牌：Grok 娘 / 大飞鱼(女仆·毛衣) / GPT 娘 / Gemini 娘，✨换人 + 敲头 / 蹦迪 / 互动动画 */
(function () {
  "use strict";
  var doc = document, BASE = "/blog-assets/mascot/";
  var THREE_SRCS = ["/blog-assets/vendor/three.module.min.js", "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js", "https://unpkg.com/three@0.160.0/build/three.module.min.js"];
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var KEY = "fx-mascot";
  var VER = "20261213e";
  var PRESETS = [
    { a: "grok-mature", b: "feiyu-maid-mature", an: "Grok 娘", bn: "大飞鱼", at: "Grok 娘", bt: "大飞鱼（女仆版）" },
    { a: "gpt-mature", b: "gemini-mature", an: "GPT 娘", bn: "Gemini 娘", at: "GPT 娘", bt: "Gemini 娘" },
    { a: "grok-mature", b: "feiyu-sweater-mature", an: "Grok 娘", bn: "大飞鱼", at: "Grok 娘", bt: "大飞鱼（毛衣版）" }
  ];
  var cur = 0, IDLE_Q = [], CLICK_Q = [];
  function art(k) { return BASE + k + ".webp?v=" + VER; }
  function fmt(t) { var p = PRESETS[cur]; return t.replace(/\{A\}/g, p.an).replace(/\{B\}/g, p.bn); }
  function buildQ() {
    IDLE_Q = [
      [0, "嗨～我是 {A}，旁边这位是 {B}！"], [1, "我是 {B}……我只是眯一会儿，没摸鱼！"], [0, "{B}，别睡啦～"],
      [1, "点下面的 🔨 能看 {A} 敲我，别点太狠哦～"], [0, "拖一拖我们，可以 360° 看哦～"], [1, "点 ✨ 换人，看看别的小姐姐～"], [0, "看累了就点 – 把我们收起来～"]
    ].map(function (q) { return [q[0], fmt(q[1])]; });
    CLICK_Q = [[0, "再戳我就敲你哦！"], [1, "哎呀，别戳啦～"], [0, "嘿嘿，被你发现啦～"], [1, "嗯哼～怎么啦？"], [0, "要不要看我敲 {B}？点 🔨 ！"], [1, "呜……我什么都没做！"]]
      .map(function (q) { return [q[0], fmt(q[1])]; });
  }
  buildQ();

  /* ---------- DOM ---------- */
  var css = "#mascot{position:fixed;right:14px;bottom:92px;z-index:1090;font-family:var(--ui,system-ui,sans-serif);-webkit-tap-highlight-color:transparent;pointer-events:none}" +
    "#mascot .m-panel{position:relative;width:320px;height:372px;transform-origin:100% 100%;transition:opacity .35s ease,transform .5s cubic-bezier(.2,.8,.2,1);pointer-events:none}" +
    "#mascot:not(.is-open) .m-panel{opacity:0;transform:scale(.25) translateY(40px);visibility:hidden;transition:opacity .25s,transform .35s,visibility 0s .35s}" +
    "#mascot .m-stage{position:absolute;left:0;right:0;top:0;bottom:38px}" +
    "#mascot canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;touch-action:pan-y}" +
    "#mascot.is-hover .m-stage{cursor:grab}#mascot.is-drag .m-stage{cursor:grabbing}" +
    "#mascot .m-cb{position:absolute;left:50%;top:20px;max-width:156px;padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.97);color:#2a2230;font-size:12.5px;line-height:1.5;font-weight:600;box-shadow:0 8px 20px -8px rgba(40,20,60,.55);border:1.5px solid rgba(229,72,77,.35);opacity:0;transform:translate(-50%,-100%) scale(.7);transform-origin:50% 100%;transition:opacity .2s,transform .3s cubic-bezier(.3,1.5,.5,1);pointer-events:none;z-index:2;text-align:center}" +
    "#mascot .m-cb::after{content:'';position:absolute;left:50%;bottom:-6px;width:10px;height:10px;background:inherit;border-right:1.5px solid rgba(229,72,77,.35);border-bottom:1.5px solid rgba(229,72,77,.35);transform:translateX(-50%) rotate(45deg)}" +
    "#mascot .m-cb.f{border-color:rgba(77,140,229,.45)}#mascot .m-cb.f::after{border-color:rgba(77,140,229,.45)}" +
    "#mascot .m-cb.show{opacity:1;transform:translate(-50%,-100%) scale(1)}html[data-theme=dark] #mascot .m-cb{background:rgba(38,41,47,.98);color:#eceef2}" +
    "#mascot .m-bar{position:absolute;left:0;right:0;bottom:0;height:32px;display:flex;gap:6px;justify-content:center;align-items:center;pointer-events:none}" +
    "#mascot .m-pill{min-height:0;height:28px;padding:0 11px;border-radius:99px;border:1px solid rgba(255,255,255,.55);background:linear-gradient(135deg,rgba(229,72,77,.92),rgba(139,92,246,.92));color:#fff;font-size:12.5px;font-weight:600;line-height:1;cursor:pointer;pointer-events:auto;box-shadow:0 6px 14px -6px rgba(139,92,246,.8);transition:transform .2s cubic-bezier(.2,.8,.2,1),filter .2s;white-space:nowrap;font-family:inherit}" +
    "#mascot .m-pill:hover{transform:translateY(-2px) scale(1.05);filter:brightness(1.08)}#mascot .m-pill:active{transform:scale(.94)}" +
    "#mascot .m-pill.min{width:28px;padding:0;background:rgba(20,22,30,.62);font-size:16px;box-shadow:none}#mascot .m-pill.min:hover{background:rgba(229,72,77,.9)}" +
    "#mascot .m-launch{position:absolute;right:0;bottom:0;width:54px;height:54px;min-height:0;padding:0;border-radius:50%;border:2px solid #fff;cursor:pointer;background:#2b2140 url(" + BASE + "grok-mature.webp?v=" + VER + ") 39.5% 1.6%/330% auto no-repeat;box-shadow:0 8px 22px -6px rgba(139,92,246,.75),0 0 0 0 rgba(229,72,77,.55);pointer-events:auto;transform:scale(.4);opacity:0;visibility:hidden;transition:transform .45s cubic-bezier(.2,.8,.2,1),opacity .25s,visibility 0s .45s;animation:m-pulse 2.8s ease-out infinite}" +
    "#mascot:not(.is-open) .m-launch{transform:none;opacity:1;visibility:visible;transition:transform .45s cubic-bezier(.2,.8,.2,1) .1s,opacity .3s .1s}" +
    "#mascot .m-launch:hover{transform:scale(1.1) rotate(-6deg)!important}" +
    "@keyframes m-pulse{0%{box-shadow:0 8px 22px -6px rgba(139,92,246,.75),0 0 0 0 rgba(229,72,77,.5)}70%,100%{box-shadow:0 8px 22px -6px rgba(139,92,246,.75),0 0 0 16px rgba(229,72,77,0)}}" +
    "#mascot .m-2d{position:absolute;left:0;right:0;bottom:38px;height:250px;display:none;align-items:flex-end;justify-content:center;pointer-events:none}" +
    "#mascot.is-2d .m-2d{display:flex}#mascot.is-2d canvas{display:none}" +
    "#mascot .m-2d img{height:230px;width:auto;filter:drop-shadow(0 12px 14px rgba(0,0,0,.35));pointer-events:auto;cursor:pointer;animation:m-bob 3.4s ease-in-out infinite;transition:transform .2s}" +
    "#mascot .m-2d img+img{height:206px;margin-left:-34px;animation-delay:-1.6s}#mascot .m-2d img.hop{animation:m-hop .5s ease}" +
    "@keyframes m-bob{50%{transform:translateY(-8px)}}@keyframes m-hop{30%{transform:translateY(-28px) scale(.96,1.05)}60%{transform:scale(1.06,.94)}}" +
    "@media (max-width:640px){#mascot{right:8px;bottom:70px}#mascot .m-panel{width:252px;height:316px}#mascot .m-cb{font-size:11.5px;max-width:124px}#mascot .m-launch{width:46px;height:46px}#mascot .m-2d{height:200px}#mascot .m-2d img{height:180px}#mascot .m-2d img+img{height:162px}#mascot .m-pill{padding:0 8px;font-size:12px}#mascot .m-bar{gap:4px}}" +
    "@media (prefers-reduced-motion:reduce){#mascot .m-launch,#mascot .m-2d img{animation:none}}";
  var st = doc.createElement("style"); st.textContent = css; doc.head.appendChild(st);

  var host = doc.createElement("div"); host.id = "mascot"; host.setAttribute("role", "complementary"); host.setAttribute("aria-label", "Grok 娘 × 大飞鱼 看板娘");
  host.innerHTML = '<div class="m-panel"><div class="m-stage"><div class="m-cb g"></div><div class="m-cb f"></div></div>' +
    '<div class="m-2d"><img alt="Grok 娘" src="' + art(PRESETS[0].a) + '"><img alt="大飞鱼（女仆版）" src="' + art(PRESETS[0].b) + '"></div>' +
    '<div class="m-bar"><button class="m-pill" type="button" data-act="bonk" aria-label="让左边的娘敲右边的">🔨 敲一下</button><button class="m-pill" type="button" data-act="dance" aria-label="一起蹦迪">💃 蹦迪</button><button class="m-pill" type="button" data-act="swap" aria-label="切换看板娘组合">✨ 换人</button><button class="m-pill min" type="button" data-act="min" aria-label="收起看板娘" title="收起">–</button></div></div>' +
    '<button class="m-launch" type="button" aria-label="展开看板娘 Grok 娘 × 大飞鱼" title="Grok 娘 × 大飞鱼"></button>';
  doc.body.appendChild(host);
  var stage = host.querySelector(".m-stage");
  var bubs = [host.querySelector(".m-cb.g"), host.querySelector(".m-cb.f")], bubUntil = [0, 0];

  var isOpen = false, booted = false, api = null, mode = "", idleT = 0, lastQuote = -1;
  function speak(ci, text, ms) {
    var b = bubs[ci]; b.textContent = text; b.classList.add("show"); bubUntil[ci] = performance.now() + (ms || 2600);
    if (mode === "2d") { b.style.left = ci ? "70%" : "30%"; b.style.top = "44px"; }
  }
  setInterval(function () { var n = performance.now(); for (var i = 0; i < 2; i++) if (bubUntil[i] && n > bubUntil[i]) { bubs[i].classList.remove("show"); bubUntil[i] = 0; } }, 250);
  function pick(len, avoid) { var i; do { i = (Math.random() * len) | 0; } while (len > 1 && i === avoid); return i; }
  function idleLoop() {
    clearTimeout(idleT);
    idleT = setTimeout(function () { if (isOpen && !doc.hidden) { lastQuote = pick(IDLE_Q.length, lastQuote); speak(IDLE_Q[lastQuote][0], IDLE_Q[lastQuote][1], 3800); } idleLoop(); }, 20000 + Math.random() * 14000);
  }
  function setOpen(v, silent) {
    isOpen = v; host.classList.toggle("is-open", v);
    try { localStorage.setItem(KEY, v ? "open" : "closed"); } catch (e) {}
    if (v) { if (!booted) boot(); if (api && api.resume) api.resume(); if (!silent) setTimeout(function () { speak(0, IDLE_Q[0][1], 3800); }, 700); idleLoop(); }
    else { clearTimeout(idleT); bubs[0].classList.remove("show"); bubs[1].classList.remove("show"); if (api && api.pause) api.pause(); }
  }
  host.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".m-pill"); if (!b) return;
    var a = b.getAttribute("data-act");
    if (a === "min") setOpen(false); else if (api && api.scene) api.scene(a);
  });
  host.querySelector(".m-launch").addEventListener("click", function () { setOpen(true); });
  doc.addEventListener("visibilitychange", function () { if (!api) return; if (doc.hidden) api.pause(); else if (isOpen) api.resume(); });

  /* ---------- 加载 Three.js ---------- */
  function webglOK() { try { var c = doc.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
  function loadThree(i) {
    if (i >= THREE_SRCS.length) return Promise.reject(new Error("three load failed"));
    var t = new Promise(function (res, rej) { setTimeout(function () { rej(new Error("timeout")); }, i === 0 ? 12000 : 9000); });
    return Promise.race([import(THREE_SRCS[i]), t]).catch(function () { return loadThree(i + 1); });
  }
  function boot() {
    booted = true;
    if (!webglOK()) return fallback2D();
    loadThree(0).then(function (T) { return build(T); }).catch(function (e) { if (window.console) console.warn("[mascot] 3D 不可用，改用 2D 立牌：", e && e.message); fallback2D(); });
  }
  function applyNames() {
    var p = PRESETS[cur], t = p.at + " × " + p.bt;
    host.setAttribute("aria-label", t + " 看板娘");
    var l = host.querySelector(".m-launch"); l.title = t; l.setAttribute("aria-label", "展开看板娘 " + t);
    var im = host.querySelectorAll(".m-2d img"); if (im[0]) { im[0].alt = p.at; im[1].alt = p.bt; }
  }
  function fallback2D() {
    mode = "2d"; host.classList.add("is-2d");
    var imgs = host.querySelectorAll(".m-2d img");
    function hop(k) { var im = imgs[k]; im.classList.remove("hop"); void im.offsetWidth; im.classList.add("hop"); setTimeout(function () { im.classList.remove("hop"); }, 800); }
    [].forEach.call(imgs, function (im, k) { im.addEventListener("click", function () { var q = CLICK_Q[pick(CLICK_Q.length, -1)]; hop(k); speak(q[0], q[1], 3000); }); });
    api = { pause: function () {}, resume: function () {}, scene: function (a) { if (a === "swap") { cur = (cur + 1) % PRESETS.length; buildQ(); applyNames(); imgs[0].src = art(PRESETS[cur].a); imgs[1].src = art(PRESETS[cur].b); hop(0); hop(1); speak(0, fmt("换我们上场！我是 {A}～"), 2200); setTimeout(function () { speak(1, fmt("我是 {B}，多多指教～"), 2200); }, 600); return; } hop(0); hop(1); speak(0, a === "bonk" ? "又在摸鱼！" : "蹦迪时间～！", 2200); setTimeout(function () { speak(1, a === "bonk" ? "哎哟！我这就写代码！" : "摇起来～", 2200); }, 700); } };
  }

  /* ================= 3D 场景（原版亚克力立牌） ================= */
  var tex = {};
  function build(THREE) {
    var W = stage.clientWidth || 320, H = stage.clientHeight || 334;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2)); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    var cv = renderer.domElement; cv.setAttribute("aria-hidden", "true"); stage.insertBefore(cv, stage.firstChild);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, W / H, .1, 60);
    var V = THREE.Vector3, PI = Math.PI, TAU = PI * 2;

    function ctex(size, draw) { var c = doc.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
    var glowTex = ctex(256, function (g, s) { var r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(160,235,255,.95)"); r.addColorStop(.45, "rgba(150,140,255,.45)"); r.addColorStop(1, "rgba(120,80,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    var shadowTex = ctex(128, function (g, s) { var r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(10,5,30,.55)"); r.addColorStop(1, "rgba(10,5,30,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    var starTex = ctex(64, function (g, s) { g.translate(s / 2, s / 2); var r = g.createRadialGradient(0, 0, 0, 0, 0, s / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,240,200,.8)"); r.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = r; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); for (var i = 0; i < 8; i++) { var a = i * PI / 4, rr = i % 2 ? 3 : s / 2 - 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); });

    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    var dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 6, 5); scene.add(dl);
    var pl1 = new THREE.PointLight(0xff5fa2, 40, 12); pl1.position.set(-3.2, 1.6, 3); scene.add(pl1);
    var pl2 = new THREE.PointLight(0x58d6ff, 40, 12); pl2.position.set(3.2, 0.8, 2.5); scene.add(pl2);

    var rig = new THREE.Group(); scene.add(rig);
    var hitMeshes = [];

    /* 底座 */
    var ped = new THREE.Group(); rig.add(ped);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.1, .32, 64), new THREE.MeshStandardMaterial({ color: 0x232a55, metalness: .8, roughness: .28 })); base.position.y = -.17; ped.add(base); base.userData.ci = -1; hitMeshes.push(base);
    var top = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 1.95, .05, 64), new THREE.MeshStandardMaterial({ color: 0x6a7bd6, metalness: .9, roughness: .18, emissive: 0x1a2260, emissiveIntensity: .6 })); top.position.y = .02; ped.add(top);
    var rim1 = new THREE.Mesh(new THREE.TorusGeometry(1.97, .03, 12, 96), new THREE.MeshBasicMaterial({ color: 0x7de7ff })); rim1.rotation.x = PI / 2; rim1.position.y = .02; ped.add(rim1);
    var rim2 = new THREE.Mesh(new THREE.TorusGeometry(2.08, .025, 12, 96), new THREE.MeshBasicMaterial({ color: 0xff7ac8 })); rim2.rotation.x = PI / 2; rim2.position.y = -.3; ped.add(rim2);
    var glow = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .85 })); glow.rotation.x = -PI / 2; glow.position.y = .055; ped.add(glow);

    /* 亚克力立牌：root(位移) > tilt(绕底边倾斜/自转) > sq(挤压) > 原版立牌内容 */
    function standee(ci, artT, edge, x, z, ry, sc) {
      var root = new THREE.Group(), tilt = new THREE.Group(), sq = new THREE.Group();
      root.add(tilt); tilt.add(sq);
      var w = 1.46, h = w * 768 / 576, th = .1, NL = 6;
      var geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 + .1, 0);
      var front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: artT, transparent: true, alphaTest: .45 })); front.position.z = th / 2 + .004; front.renderOrder = 3; sq.add(front);
      var bk = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: artT, color: 0x8d97b8, transparent: true, alphaTest: .45, side: THREE.BackSide })); bk.position.z = -th / 2 - .004; bk.renderOrder = 0; sq.add(bk);
      var edgeMats = [];
      for (var i = 0; i < NL; i++) {
        var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: edge, color: 0xbfeaff, transparent: true, opacity: i === 0 || i === NL - 1 ? .55 : .28, depthWrite: false, side: THREE.DoubleSide }));
        m.position.z = -th / 2 + th * i / (NL - 1); m.renderOrder = 1; sq.add(m); edgeMats.push(m.material);
      }
      var halo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: edge, color: 0x62d8ff, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      halo.scale.set(1.07, 1.05, 1); halo.position.set(0, 0, -th / 2 - .02); halo.renderOrder = 1; sq.add(halo); edgeMats.push(halo.material);
      var foot = new THREE.Mesh(new THREE.BoxGeometry(w * .62, .1, .46), new THREE.MeshStandardMaterial({ color: 0xcfeeff, transparent: true, opacity: .55, roughness: .08, metalness: .2 })); foot.position.y = .06; tilt.add(foot);
      var fe = new THREE.LineSegments(new THREE.EdgesGeometry(foot.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 })); fe.position.copy(foot.position); tilt.add(fe);
      var sh = new THREE.Mesh(new THREE.CircleGeometry(.95, 32), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.rotation.x = -PI / 2; sh.position.set(0, .017, .05); sh.scale.set(1, .55, 1); root.add(sh);
      root.position.set(x, .045, z); tilt.rotation.y = ry; root.scale.setScalar(sc); ped.add(root);
      front.userData.ci = ci; hitMeshes.push(front);
      return { edgeMats: edgeMats, ci: ci, root: root, tilt: tilt, sq: sq, front: front, bk: bk, baseX: x, baseZ: z, baseRy: ry, sc: sc, h: h,
        P: { px: 0, jy: 0, rz: 0, rx: 0, spin: 0, sy: 1 }, T: { px: 0, jy: 0, rz: 0, rx: 0, spin: 0 }, alt: false, sqv: 0, sqs: 0, sqRest: 0, rate: 10, hopAt: 0 };
    }
    var G = standee(0, tex[PRESETS[0].a], tex[PRESETS[0].a + "_edge"], -.74, .12, .2, 1);
    var F = standee(1, tex[PRESETS[0].b], tex[PRESETS[0].b + "_edge"], .78, -.12, -.2, 1.02);
    var chars = [G, F];
    var headAnchor = [new THREE.Object3D(), new THREE.Object3D()];
    chars.forEach(function (c, i) { headAnchor[i].position.set(0, c.h + .12, .1); c.sq.add(headAnchor[i]); });

    /* 环绕：光环 / 3D 星星 / 星光粒子（原版） */
    var orbit = new THREE.Group(); orbit.position.y = 1.15; rig.add(orbit);
    var rings = [[1.8, .014, 0x7de7ff, 1.25, .2], [2.0, .012, 0xff7ac8, 1.0, -.5], [2.18, .01, 0xffd27a, 1.5, .9]].map(function (c) {
      var r = new THREE.Mesh(new THREE.TorusGeometry(c[0], c[1], 8, 120), new THREE.MeshBasicMaterial({ color: c[2], transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false }));
      r.rotation.x = c[3]; r.rotation.y = c[4]; orbit.add(r); return r;
    });
    var starCols = [0xffd27a, 0x7de7ff, 0xff7ac8, 0xb59bff], stars = [];
    for (var i = 0; i < 12; i++) {
      var stm = new THREE.Mesh(new THREE.OctahedronGeometry(.075 + (i % 3) * .02), new THREE.MeshBasicMaterial({ color: starCols[i % 4] }));
      stm.scale.set(1, 1.5, 1); orbit.add(stm); stars.push({ m: stm, r: 1.55 + (i % 4) * .22, a: i * .52, sp: (.4 + (i % 5) * .12) * (i % 2 ? 1 : -1), y: (Math.random() - .5) * 1.7, ph: Math.random() * 6 });
    }
    var NP = 70, ppos = new Float32Array(NP * 3), pd = [];
    for (var j = 0; j < NP; j++) { var a0 = Math.random() * TAU, rr = 1.2 + Math.random() * 1.3, yy = (Math.random() - .3) * 3.2; pd.push({ a: a0, r: rr, y: yy, sp: (.05 + Math.random() * .12) * (Math.random() < .5 ? 1 : -1) }); }
    var pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(ppos, 3));
    var pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: starTex, size: .2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, opacity: .9 })); pts.frustumCulled = false; scene.add(pts);
    pts.position.y = .55;

    /* ---- 3D 充气小锤子 ---- */
    var hammer = new THREE.Group(), hIn = new THREE.Group(); hammer.add(hIn); rig.add(hammer);
    var gloss = function (c, e) { return new THREE.MeshStandardMaterial({ color: c, roughness: .22, metalness: .05, emissive: e || 0x000000, emissiveIntensity: .25 }); };
    var outlineM = new THREE.MeshBasicMaterial({ color: 0x3a1230, side: THREE.BackSide });
    function outlined(mesh, k) { var o = new THREE.Mesh(mesh.geometry, outlineM); o.scale.setScalar(k || 1.06); mesh.add(o); return mesh; }
    var handle = outlined(new THREE.Mesh(new THREE.CylinderGeometry(.05, .058, .95, 18), gloss(0xfff1c4)), 1.1); handle.position.y = .4; hIn.add(handle);
    [.12, .34, .56].forEach(function (yy) { var b = new THREE.Mesh(new THREE.CylinderGeometry(.058, .06, .075, 18), gloss(0xff4b6e)); b.position.y = yy; hIn.add(b); });
    var knob = outlined(new THREE.Mesh(new THREE.SphereGeometry(.075, 16, 12), gloss(0xff4b6e)), 1.1); knob.position.y = -.08; hIn.add(knob);
    var hHead = new THREE.Group(); hHead.position.y = .95; hIn.add(hHead);
    var cap = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(.22, .42, 10, 24), gloss(0xff5d85, 0x500014)), 1.05); cap.rotation.z = PI / 2; hHead.add(cap);
    [-.29, .29].forEach(function (xx) { var t = new THREE.Mesh(new THREE.TorusGeometry(.225, .03, 10, 32), gloss(0xfff2a0)); t.rotation.y = PI / 2; t.position.x = xx; hHead.add(t); });
    var shine = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })); shine.scale.set(.1, .04, .03); shine.position.set(-.1, .14, .16); hHead.add(shine);
    hammer.visible = false; hammer.scale.setScalar(.0001);
    var hm = { s: 0, on: false, pop: 0, ang: 0, x: 0, y: 0, z: .75, hit: -9 };

    /* ---- 大飞鱼头顶的 3D 金星环 ---- */
    var starShape = new THREE.Shape();
    for (var si = 0; si < 10; si++) { var sa = -PI / 2 + si * PI / 5, sr = si % 2 ? .1 : .22; starShape[si ? "lineTo" : "moveTo"](Math.cos(sa) * sr, Math.sin(sa) * sr); }
    starShape.closePath();
    var starGeo = new THREE.ExtrudeGeometry(starShape, { depth: .07, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 2 }); starGeo.translate(0, 0, -.035);
    var orbitRing = new THREE.Group(); orbitRing.visible = false; rig.add(orbitRing);
    var ringStars = [];
    for (var rk = 0; rk < 5; rk++) { var rs = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xffd84a, roughness: .25, emissive: 0xffa000, emissiveIntensity: .9 })); rs.scale.setScalar(1.35); orbitRing.add(rs); ringStars.push(rs); }

    /* ---- 精灵粒子 ---- */
    var texCache = {};
    function emojiTex(txt, kind) {
      if (texCache[txt]) return texCache[txt];
      var t = ctex(128, function (g, s) {
        g.textAlign = "center"; g.textBaseline = "middle";
        if (kind === "zz") {
          var r = g.createRadialGradient(s * .4, s * .38, 4, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(.7, "rgba(170,210,255,.85)"); r.addColorStop(1, "rgba(120,170,255,.55)");
          g.fillStyle = r; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 3, 0, TAU); g.fill(); g.strokeStyle = "rgba(80,120,220,.9)"; g.lineWidth = 4; g.stroke();
          g.fillStyle = "#3a62c8"; g.font = "900 70px sans-serif"; g.fillText(txt, s / 2, s / 2 + 4);
        } else if (kind === "note") { g.fillStyle = "#fff"; g.strokeStyle = "#ff4fa0"; g.lineWidth = 8; g.font = "900 90px sans-serif"; g.strokeText(txt, s / 2, s / 2); g.fillText(txt, s / 2, s / 2); }
        else { g.font = "84px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.fillText(txt, s / 2, s / 2 + 4); }
      });
      texCache[txt] = t; return t;
    }
    var pool = [], PN = 70, pg2 = new THREE.Group(); rig.add(pg2);
    for (var pi = 0; pi < PN; pi++) { var spm = new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }); var sp = new THREE.Sprite(spm); sp.visible = false; sp.renderOrder = 20; pg2.add(sp); pool.push({ s: sp, life: 0, age: 0, vel: new V(), size: 1, grow: 0, grav: 0, spin: 0 }); }
    function spawn(t, pos, vel, life, size, o) {
      o = o || {}; var p = null; for (var i = 0; i < PN; i++) if (pool[i].life <= 0) { p = pool[i]; break; } if (!p) return;
      p.s.material.map = t; p.s.material.needsUpdate = true; p.s.material.color.set(o.color || 0xffffff); p.s.position.copy(pos); p.vel.copy(vel); p.life = life; p.age = 0; p.size = size; p.grow = o.grow || 0; p.grav = o.grav || 0; p.spin = o.spin || 0; p.s.material.rotation = o.rot || 0; p.s.visible = true;
    }
    function pTick(dt) {
      for (var i = 0; i < PN; i++) { var p = pool[i]; if (p.life <= 0) continue; p.age += dt; if (p.age >= p.life) { p.life = 0; p.s.visible = false; continue; } var u = p.age / p.life; p.vel.y += p.grav * dt; p.s.position.addScaledVector(p.vel, dt); var pop = Math.min(1, p.age / .14); p.s.scale.setScalar(p.size * (pop + p.grow * u)); p.s.material.opacity = Math.min(1, p.age / .08) * (u > .6 ? 1 - (u - .6) / .4 : 1); p.s.material.rotation += p.spin * dt; }
    }
    var TX = {
      zz: function () { return emojiTex("Z", "zz"); }, zz2: function () { return emojiTex("z", "zz"); },
      dizzy: function () { return emojiTex("\uD83D\uDCAB"); }, anger: function () { return emojiTex("\uD83D\uDCA2"); }, boom: function () { return emojiTex("\uD83D\uDCA5"); },
      n1: function () { return emojiTex("\u266A", "note"); }, n2: function () { return emojiTex("\u266B", "note"); }, heart: function () { return emojiTex("\uD83D\uDC96"); }, spark: function () { return emojiTex("\u2728"); }
    };
    function tx(n) { return n === "star" ? starTex : TX[n](); }
    var tmpV = new V();
    function headPos(c, dy, dx) { headAnchor[c.ci].getWorldPosition(tmpV); var v = tmpV.clone(); rig.worldToLocal(v); v.y += dy || 0; v.x += dx || 0; return v; }
    /* 把 rig 局部坐标转回：headAnchor 的世界坐标经 rig 逆变换得到 rig 局部；粒子在 rig 下，所以直接用局部坐标 */
    function burst(pos, n, spd, names) {
      for (var i = 0; i < n; i++) { var a = Math.random() * TAU, e = (Math.random() - .3) * 1.4, nm = names[i % names.length]; spawn(tx(nm), pos, new V(Math.cos(a) * spd * (.5 + Math.random() * .7), Math.sin(e) * spd + 1.1, Math.sin(a) * spd * .5 + .4), .8 + Math.random() * .6, .32 + Math.random() * .3, { grav: -2.5, spin: (Math.random() - .5) * 6, color: nm === "star" ? [0xffe27a, 0xaaf0ff, 0xff9ad6][i % 3] : 0xffffff }); }
    }

    /* ---- 状态机 ---- */
    var time = 0, scn = null, nextAt = 6, shake = 0, auto = !reduce, calm = reduce, dragging = false, lastDrag = -99, lastInteract = 0;
    function sm(x, a, b) { var u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }
    function mix(a, b, u) { return a + (b - a) * u; }
    function backOut(u) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }
    function fire(k, t, t0, fn) { if (t >= t0 && !scn.fired[k]) { scn.fired[k] = 1; fn(); } }
    function say(ci, txt, ms) { speak(ci, txt, ms || 2300); }
    function setArt(c, alt) { c.alt = alt; c.front.material.color.setHex(alt ? 0xffc2c2 : 0xffffff); }
    function applyPreset(i) {
      cur = i; var p = PRESETS[i]; buildQ(); applyNames();
      [p.a, p.b].forEach(function (k, ci) { var c = chars[ci], t = tex[k], e = tex[k + "_edge"]; c.front.material.map = t; c.bk.material.map = t; c.edgeMats.forEach(function (mm) { mm.map = e; mm.needsUpdate = true; }); c.front.material.needsUpdate = true; c.bk.material.needsUpdate = true; });
    }
    function idlePose(c, t) {
      var k = calm ? 0 : 1, T = c.T, s = c.ci === 0 ? 1 : -1;
      T.px = 0; T.jy = 0; T.spin = 0; T.rx = 0;
      T.rz = s * .025 * k + Math.sin(t * 1.1 + c.ci * 2) * .03 * k;
      c.rate = 8;
      if (!scn && !calm && time > c.hopAt) { c.hopAt = time + 6 + Math.random() * 7; c.hopStart = time; }
      if (c.hopStart != null && time - c.hopStart < .55) { var u = (time - c.hopStart) / .55; T.jy = Math.sin(u * PI) * .22; }
    }
    var SC = {};
    SC.bonk = { dur: 7.4, f: function (t) {
      var u, w, sw;
      /* 1. 大飞鱼犯困 */
      if (t < 2.95) { F.T.rz = .16 + Math.sin(t * 2.0) * .05; F.T.rx = .04; F.rate = 6; }
      for (var zi = 0; zi < 4; zi++) fire("z" + zi, t, .2 + zi * .62, function () { spawn(tx(zi % 2 ? "zz2" : "zz"), headPos(F, -.25, .5), new V(.18, .34, .1), 2.2, .4 + zi * .05, { grow: .5 }); });
      /* 2. Grok 凑过去 */
      u = sm(t, .9, 1.9); G.T.px = mix(0, .5, u); G.T.rz = mix(0, -.1, u);
      if (t > .9 && t < 2.0) G.T.jy = Math.abs(Math.sin(t * 14)) * .07;
      fire("pop", t, 1.45, function () { hm.on = true; hm.pop = 0; spawn(tx("star"), new V(G.baseX + .3, 1.7, .6), new V(.3, .7, .3), .6, .5, { grow: .8, color: 0xffe27a }); say(0, "又在摸鱼！", 2200); });
      /* 蓄力 */
      w = sm(t, 2.05, 2.75);
      if (t > 1.9 && t < 2.8) { G.T.rz = mix(-.1, .1, w); G.T.jy = 0; }
      /* 挥下 */
      if (t >= 2.8 && t < 3.05) { sw = sm(t, 2.8, 2.95); G.T.rz = mix(.1, -.2, sw); G.T.px = .5 + .08 * sw; }
      fire("hit", t, 2.95, function () {
        var hp = headPos(F, -.35, 0); F.sqs = .3; F.sqv = 6.5; shake = .3; hm.hit = time;
        setArt(F, true);
        burst(hp.clone().add(new V(.1, .45, .3)), 12, 2.3, ["star", "star", "dizzy"]);
        spawn(tx("boom"), hp.clone().add(new V(.55, .55, .7)), new V(.1, .3, 0), .55, .7, { grow: .5 });
        spawn(tx("anger"), hp.clone().add(new V(.6, .35, .5)), new V(.1, .6, 0), 1.3, .62, { grow: .3 });
        orbitRing.visible = true; say(1, "哎哟！", 1400);
      });
      /* 3. 被敲扁、摇晃、金星 */
      if (t > 2.95 && t < 4.6) { F.sqRest = .3; F.T.rz = Math.sin((t - 2.95) * 9) * .12 * (1 - sm(t, 3.9, 4.6)); F.rate = 20; }
      if (t > 2.95 && t < 4.7 && (((t * 6) | 0) !== (((t - .016) * 6) | 0))) spawn(tx("dizzy"), headPos(F, .25, (Math.random() - .5) * .9), new V((Math.random() - .5) * .5, .45, 0), 1.2, .46, { spin: 3 });
      fire("b2", t, 3.5, function () { say(1, "哎哟！我这就写代码！", 2300); });
      fire("b4", t, 3.9, function () { say(0, "嘿嘿～快写代码～", 2200); });
      fire("b3", t, 4.9, function () { say(1, "别敲啦，会变笨的！", 2200); });
      if (t > 3.05 && t < 4.6) { G.T.rz = -.12 + Math.sin(t * 3) * .03; }
      /* 4. 弹回 */
      fire("rel", t, 4.6, function () { F.sqs = -.34; F.sqv = -5; F.sqRest = 0; orbitRing.visible = false; setArt(F, true); setArt(G, true); burst(headPos(F, 0, 0), 7, 1.6, ["star", "heart"]); });
      if (t > 4.6 && t < 6.0) { var hh = Math.abs(Math.sin((t - 4.6) * 5.2)) * .26 * (1 - sm(t, 5.6, 6.0)); G.T.jy = hh; F.T.jy = hh; G.T.rz = Math.sin(t * 12) * .06; F.T.rz = -Math.sin(t * 12) * .06; }
      fire("hide", t, 5.6, function () { hm.on = false; });
      if (t >= 6.0) { u = sm(t, 6.0, 7.0); G.T.px = mix(.5, 0, u); G.T.rz = mix(G.T.rz, 0, u); }
      fire("norm", t, 6.6, function () { setArt(G, false); setArt(F, false); say(0, "下次还敲你～", 1800); });
    } };
    SC.dance = { dur: 7.2, f: function (t) {
      var bt = t / .5, env = sm(t, .2, .6) * (1 - sm(t, 6.4, 7.1)), fin = t > 6.0;
      chars.forEach(function (c) {
        var ph = c.ci === 0 ? 0 : PI, s = c.ci === 0 ? 1 : -1, k = Math.sin(bt * PI + ph);
        c.T.jy = Math.abs(Math.sin(bt * PI + ph * .5)) * (fin ? .34 : .22) * env;
        c.T.rz = k * .16 * env; c.T.px = s * -.18 * sm(t, 0, .5) * (1 - sm(t, 6.4, 7.1));
        c.rate = 18;
        if (t > 3.0 && t < 4.2) c.T.spin = sm(t, 3.0, 4.2) * TAU; else if (t >= 4.2) c.T.spin = TAU;
        if (fin) c.T.rz = Math.sin(t * 10) * .05;
      });
      fire("alt", t, .4, function () { setArt(G, true); setArt(F, true); });
      if (((t * 3.4) | 0) !== (((t - .016) * 3.4) | 0) && t < 6.6) { var n = (t * 3.4) | 0, c2 = n % 3 ? G : F; spawn(tx(["n1", "n2", "spark", "heart"][n % 4]), headPos(c2, -.1, (n % 2 ? .6 : -.6)), new V(n % 2 ? .35 : -.35, .9, 0), 1.6, .5, { grow: .4, spin: n % 2 ? -.8 : .8 }); }
      fire("d1", t, .4, function () { say(0, "蹦迪时间～！", 1800); say(1, "摇起来～", 1800); });
      fire("fin", t, 6.0, function () { burst(headPos(G, 0, 0), 9, 2.2, ["star", "heart", "spark"]); burst(headPos(F, 0, 0), 9, 2.2, ["star", "spark", "heart"]); say(1, "耶！", 1600); });
      fire("end", t, 6.9, function () { setArt(G, false); setArt(F, false); });
    } };
    SC.swap = { dur: 1.7, f: function (t) {
      chars.forEach(function (c) { c.T.spin = sm(t, 0, 1.05) * TAU; c.T.jy = Math.sin(Math.min(1, t / 1.1) * PI) * .16; c.rate = 16; });
      fire("sw", t, .5, function () { applyPreset(scn.next); burst(headPos(G, -.2, 0), 8, 1.8, ["star", "spark", "heart"]); burst(headPos(F, -.2, 0), 8, 1.8, ["star", "spark", "heart"]); });
      fire("s0", t, .85, function () { say(0, fmt("换我们上场！我是 {A}～"), 2300); });
      fire("s1", t, 1.25, function () { say(1, fmt("我是 {B}，多多指教～"), 2300); });
    } };
    SC.hop = { dur: 1.6, f: function (t) {
      var h = t < 1.1 ? Math.abs(Math.sin(t * PI / .55)) * .28 : 0; G.T.jy = h; F.T.jy = h * .85; G.T.rz = Math.sin(t * 9) * .05; F.T.rz = -Math.sin(t * 9) * .05;
      fire("a", t, .05, function () { setArt(G, true); setArt(F, true); burst(headPos(G, -.3, 0), 5, 1.4, ["star", "spark"]); });
      fire("q", t, .2, function () { var q = CLICK_Q[pick(CLICK_Q.length, -1)]; say(q[0], q[1], 2200); });
      fire("b", t, 1.3, function () { setArt(G, false); setArt(F, false); });
    } };
    function startScene(name, force) { if (scn && !force) return false; var d = SC[name]; if (!d) return false; scn = { name: name, t: 0, fired: {}, f: d.f, dur: d.dur }; return true; }
    function endScene() { scn = null; nextAt = time + 5 + Math.random() * 3; chars.forEach(function (c) { c.sqRest = 0; c.T.spin = 0; c.P.spin = c.P.spin % TAU; setArt(c, false); }); orbitRing.visible = false; hm.on = false; }
    function autoPick() { var r = Math.random(); startScene(r < .4 ? "bonk" : r < .7 ? "dance" : "hop"); }

    /* ---- 每帧 ---- */
    function damp(c, dt) {
      var kk = 1 - Math.exp(-dt * c.rate), P = c.P, T = c.T;
      P.px += (T.px - P.px) * kk; P.jy += (T.jy - P.jy) * kk; P.rz += (T.rz - P.rz) * kk; P.rx += (T.rx - P.rx) * kk; P.spin += (T.spin - P.spin) * Math.min(1, kk * 1.4);
      c.sqv += (-150 * (c.sqs - c.sqRest) - 11 * c.sqv) * dt; c.sqs += c.sqv * dt;
      if (c.sqs > .6) { c.sqs = .6; c.sqv = 0; } if (c.sqs < -.5) { c.sqs = -.5; c.sqv = 0; }
    }
    function apply(c, t) {
      var P = c.P, q = c.sqs, br = Math.sin(t * 2 + c.ci) * (calm ? 0 : .012);
      c.root.position.set(c.baseX + P.px, .045 + Math.max(0, P.jy), c.baseZ);
      c.tilt.rotation.set(P.rx, c.baseRy + P.spin, P.rz);
      c.sq.scale.set(1 + q * .55 - br * .5, 1 - q + br, 1);
      var js = 1 / (1 + Math.max(0, P.jy) * 1.3);
    }
    function hammerTick(dt, t) {
      if (hm.on) { hm.pop = Math.min(1, hm.pop + dt * 4.5); hm.s = Math.max(.0001, backOut(hm.pop)); }
      else { hm.s = Math.max(0, hm.s - dt * 5); }
      hammer.visible = hm.s > .001; hammer.scale.setScalar(Math.max(.0001, hm.s * .86));
      if (!hammer.visible) return;
      var st = scn && scn.name === "bonk" ? scn.t : 0, ang, gx = G.baseX + G.P.px;
      /* 握把位置：Grok 右侧身前 */
      hm.x = gx + .62; hm.y = .72 + G.P.jy;
      ang = .12;
      if (st > 1.9) ang = mix(.12, 1.25, sm(st, 1.95, 2.75));
      if (st >= 2.8) ang = mix(1.25, -.3, sm(st, 2.8, 2.95));
      if (st > 3.05) ang = mix(-.3, -.2, sm(st, 3.05, 3.6));
      if (st > 4.6) ang = mix(-.2, .12, sm(st, 4.6, 5.4));
      hammer.position.set(hm.x, hm.y, hm.z);
      hammer.rotation.z = ang;
      var sqh = Math.exp(-(time - hm.hit) * 16); hHead.scale.set(1 + .14 * sqh, 1 - .3 * sqh, 1 + .14 * sqh);
    }
    var projV = new V();
    function placeBubbles() {
      var W2 = stage.clientWidth, H2 = stage.clientHeight, both = bubs[0].classList.contains("show") && bubs[1].classList.contains("show");
      chars.forEach(function (c, i) {
        if (!bubs[i].classList.contains("show")) return;
        headAnchor[i].getWorldPosition(projV); projV.y += .12; projV.project(camera);
        var x = (projV.x * .5 + .5) * W2, y = (-projV.y * .5 + .5) * H2, half = Math.min(82, W2 * .3);
        if (both) x += i ? 30 : -30;
        x = Math.max(half, Math.min(W2 - half, x)); bubs[i].style.left = x + "px"; bubs[i].style.top = Math.max(40, y - 26) + "px";
      });
    }
    function step(dt) {
      time += dt;
      chars.forEach(function (c) { idlePose(c, time); });
      if (scn) { scn.t += dt; scn.f(scn.t, dt); if (scn.t > scn.dur) endScene(); }
      else if (auto && isOpen && !dragging && time >= nextAt && !doc.hidden) autoPick();
      chars.forEach(function (c) { damp(c, dt); apply(c, time); });
      hammerTick(dt, time);
      var k = calm ? .35 : 1;
      rings[0].rotation.z += dt * .5 * k; rings[1].rotation.z -= dt * .38 * k; rings[2].rotation.z += dt * .26 * k;
      rim1.material.color.setHSL((.52 + Math.sin(time * .6) * .05), .9, .68); rim2.material.color.setHSL((.9 + Math.sin(time * .5) * .04), .9, .7);
      glow.material.opacity = .7 + Math.sin(time * 2.2) * .15 * k;
      stars.forEach(function (s) { s.a += s.sp * dt * k; s.m.position.set(Math.cos(s.a) * s.r, s.y + Math.sin(time * 1.5 + s.ph) * .12 * k, Math.sin(s.a) * s.r * .85); s.m.rotation.y += dt * 2; s.m.rotation.z += dt * .8; });
      var p = pg.attributes.position.array;
      for (var q = 0; q < NP; q++) { var d = pd[q]; d.a += d.sp * dt * k; p[q * 3] = Math.cos(d.a) * d.r; p[q * 3 + 1] = d.y + Math.sin(time * 1.2 + q) * .08 * k; p[q * 3 + 2] = Math.sin(d.a) * d.r * .8; }
      pg.attributes.position.needsUpdate = true;
      pl1.position.x = -3.2 + Math.sin(time * .8) * .8; pl2.position.x = 3.2 + Math.cos(time * .7) * .8;
      if (orbitRing.visible) {
        var hp = headPos(F, .42, 0); orbitRing.position.copy(hp); orbitRing.rotation.y += dt * 4.2;
        for (var i = 0; i < 5; i++) { var a = i * TAU / 5; ringStars[i].position.set(Math.cos(a) * .62, Math.sin(a * 2 + time * 6) * .07, Math.sin(a) * .42); ringStars[i].rotation.y = time * 5 + i; }
      }
      pTick(dt);
      if (!dragging && time - lastDrag > 4) { var tgt = Math.round(spin / TAU) * TAU; spin += (tgt - spin) * (1 - Math.exp(-dt * 3)); }
      tiltX += (ptx - tiltX) * (1 - Math.exp(-5 * dt)); tiltY += (pty - tiltY) * (1 - Math.exp(-5 * dt));
      rig.rotation.y = spin + tiltX * .5; rig.rotation.x = tiltY * .14 - .04;
      shake = Math.max(0, shake - dt * 1.8);
      rig.position.x = Math.sin(time * 70) * shake * .06; rig.position.y = Math.sin(time * 1.6) * .05 * k + Math.sin(time * 83) * shake * .04;
      var br = 1 + Math.sin(time * 2) * .008 * k; rig.scale.setScalar(br);
      placeBubbles();
    }
    var spin = 0, spinV = 0, tiltX = 0, tiltY = 0, ptx = 0, pty = 0;
    function fit() {
      var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h;
      var dist = Math.max(6.9, 7.1 / camera.aspect); camera.position.set(0, 1.35, dist); camera.lookAt(0, 1.0, 0); camera.updateProjectionMatrix();
    }
    fit(); if (window.ResizeObserver) new ResizeObserver(function () { fit(); renderNow(); }).observe(stage); else window.addEventListener("resize", fit);
    function renderNow() { renderer.render(scene, camera); }

    /* ---- 交互 ---- */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), down = null;
    function hitTest(e) {
      var r = cv.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom || !isOpen) return -2;
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
      var hs = ray.intersectObjects(hitMeshes, false); if (!hs.length) return -2; var ci = hs[0].object.userData.ci; return ci == null ? -1 : ci;
    }
    function onDown(e) {
      if (e.button != null && e.button !== 0) return; var ci = hitTest(e); if (ci === -2) return;
      down = { x: e.clientX, rx: spin, ci: ci, moved: false, y: e.clientY }; host.classList.add("is-drag"); spinV = 0;
    }
    function onMove(e) {
      var r = stage.getBoundingClientRect();
      ptx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth * .5)));
      pty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight * .5)));
      if (down) { var dx = e.clientX - down.x; if (Math.abs(dx) > 5 || Math.abs(e.clientY - down.y) > 5) down.moved = true; if (down.moved) { dragging = true; lastDrag = time; spin = down.rx + dx * .014; } return; }
      if (e.pointerType === "touch") return; host.classList.toggle("is-hover", hitTest(e) !== -2);
    }
    function onUp() {
      if (!down) return; var d = down; down = null; host.classList.remove("is-drag"); dragging = false; lastDrag = time;
      if (!d.moved) clickChar(d.ci);
    }
    function clickChar(ci) {
      lastInteract = time; var c = ci >= 0 ? chars[ci] : null; if (c) { c.sqs = -.12; c.sqv = -3; }
      if (scn) { var q = CLICK_Q[pick(CLICK_Q.length, -1)]; say(q[0], q[1], 1600); return; }
      var r = Math.random();
      if (r < .45) startScene("bonk"); else if (r < .72) startScene("dance"); else startScene("hop");
    }
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", function () { down = null; dragging = false; host.classList.remove("is-drag"); }, { passive: true });
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); pause(); if (cv.parentNode) cv.parentNode.removeChild(cv); fallback2D(); });

    /* ---- 主循环 ---- */
    var raf = 0, last = 0, running = false, debugging = false;
    function frame(now) {
      raf = 0; if (!running) return;
      var dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
      step(dt); renderNow();
      raf = requestAnimationFrame(frame);
    }
    function resume() { if (debugging) return; if (running && raf) return; running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
    function pause() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    mode = "3d"; host.classList.add("is-3d");
    api = { pause: pause, resume: resume, scene: function (n) { lastInteract = time; if (n === "swap") { if (scn) { if (scn.name === "swap") return; endScene(); } startScene("swap", true); scn.next = (cur + 1) % PRESETS.length; return; } if (!scn) startScene(n); } };
    function resetAll() {
      time = 0; scn = null; orbitRing.visible = false; hm.on = false; hm.s = 0; hm.pop = 0; spin = 0;
      chars.forEach(function (c) { var z = { px: 0, jy: 0, rz: 0, rx: 0, spin: 0 }; for (var k in z) { c.P[k] = z[k]; c.T[k] = z[k]; } c.sqs = 0; c.sqv = 0; c.sqRest = 0; c.hopStart = null; c.hopAt = 1e9; setArt(c, false); });
      pool.forEach(function (p) { p.life = 0; p.s.visible = false; }); bubs.forEach(function (b) { b.classList.remove("show"); });
    }
    window.__mascot = {
      open: function () { setOpen(true); }, close: function () { setOpen(false); }, isOpen: function () { return isOpen; }, mode: function () { return mode; },
      scene: function (n) { var ok = startScene(n, true); if (ok && n === "swap") scn.next = (cur + 1) % PRESETS.length; return ok; }, preset: function (i) { if (i != null) { applyPreset(i); renderNow(); } return cur; },
      debug: function (n, t, rot) {
        debugging = true; pause(); resetAll(); auto = false; if (n) startScene(n, true); if (rot != null) spin = rot;
        var N = Math.round((t || 0) * 60); for (var i = 0; i < N; i++) { step(1 / 60); for (var j = 0; j < 2; j++) if (bubUntil[j]) bubUntil[j] = performance.now() + 60000; }
        renderNow(); return { t: time, scene: scn && scn.name };
      },
      debugEnd: function () { debugging = false; auto = !reduce; resetAll(); nextAt = 6; if (isOpen) resume(); }
    };
    chars.forEach(function (c) { c.hopAt = 5 + Math.random() * 5; });
    step(.016); renderNow();
    if (isOpen) resume(); else pause();
  }

  /* ---------- 贴图预加载 ---------- */
  var _build = build;
  build = function (THREE) {
    return new Promise(function (res, rej) {
      var L = new THREE.TextureLoader(), names = {}, left = 0, bad = false;
      var keys = []; PRESETS.forEach(function (p) { [p.a, p.b].forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); }); keys.forEach(function (k) { names[k] = k + ".webp?v=" + VER; names[k + "_edge"] = k + "_edge.webp?v=" + VER; });
      Object.keys(names).forEach(function (k) {
        left++;
        L.load(BASE + names[k], function (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[k] = t; if (--left === 0 && !bad) { try { _build(THREE); res(); } catch (e) { rej(e); } } }, undefined, function () { bad = true; rej(new Error("texture " + names[k])); });
      });
    });
  };

  /* ---------- 启动 ---------- */
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  var wantOpen = saved ? saved === "open" : window.innerWidth >= 1100;
  function start() { setOpen(wantOpen, true); if (wantOpen) setTimeout(function () { speak(0, saved === "open" ? "欢迎回来～" : IDLE_Q[0][1], 3600); }, 1200); }
  var go = function () { if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 900); };
  if (doc.readyState === "complete") go(); else window.addEventListener("load", go);
})();
