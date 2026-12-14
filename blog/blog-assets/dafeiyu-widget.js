/*! dafeiyu-widget.js v7.7 (20261213za) — GPT 娘 三图自动轮换 — 大肥鱼 × Grok 娘 双人 360° 看板娘插件 · blog.iorzn.com
 * 嵌入任意网站：<script src="https://blog.iorzn.com/blog-assets/dafeiyu-widget.js" defer><\/script>
 * 可选属性：data-base-url="https://your.cdn/mascot/"  data-collapsed="true|false"  data-character="feiyu|grok|claude|gpt|gemini"
 *          data-bottom="96"（固定距底部像素，不再自动避让底部播放器）  data-right="18"
 */
(function () {
  "use strict";
  if (window.__dafeiyuWidgetLoaded) return;
  window.__dafeiyuWidgetLoaded = true;
  var doc = document;
  var SCRIPT = doc.currentScript || (function () {
    var s = doc.getElementsByTagName("script");
    for (var i = s.length - 1; i >= 0; i--) if (/dafeiyu-widget\.js/.test(s[i].src)) return s[i];
    return null;
  })();
  function attr(n) { return SCRIPT ? SCRIPT.getAttribute(n) : null; }
  var SRC = (SCRIPT && SCRIPT.src) || location.href;
  var VER = (SRC.match(/[?&]v=([^&#]+)/) || [])[1] || "20261213m";
  var BASE = attr("data-base-url") || SRC.replace(/[?#].*$/, "").replace(/[^\/]*$/, "") + "mascot/";
  if (BASE.slice(-1) !== "/") BASE += "/";
  function url(f) { return BASE + f + "?v=" + VER; }
  var REDUCE = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var KEY = "dafeiyu-duo", store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { store = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  var FORCED_BOTTOM = attr("data-bottom") != null && attr("data-bottom") !== "" ? parseFloat(attr("data-bottom")) : null;
  var FORCED_RIGHT = attr("data-right") != null && attr("data-right") !== "" ? parseFloat(attr("data-right")) : null;

  /* ---------------- 角色数据 ---------------- */
  var FEIYU_ANGLES = [{ d: 0, l: "0° 正面" }, { d: 45, l: "45°" }, { d: 90, l: "90° 右侧" }, { d: 180, l: "180° 背面" }, { d: 270, l: "270° 左侧" }, { d: 315, l: "315°" }];
  var GROK_ANGLES = [{ d: 0, l: "0° 正面" }, { d: 90, l: "90° 左侧" }, { d: 180, l: "180° 背面" }, { d: 270, l: "270° 右侧" }];
  var FEIYU_EMO = {
    normal: { e: "🙂", n: "日常", f: "expr-normal.webp", fx: "spark", lines: ["主人好～我是大肥鱼，今天也要元气满满哦！", "拖一拖我，可以 360° 转圈看我的女仆裙～"] },
    smile: { e: "😊", n: "微笑", f: "expr-smile.webp", fx: "spark", lines: ["嘿嘿，被你夸了，尾巴都要摇起来啦～✨", "今天的博客也超好看，奖励你一个微笑！"] },
    blush: { e: "😳", n: "害羞", f: "expr-blush.webp", fx: "heart", lines: ["诶、诶？不要一直盯着人家看啦……", "呜…脸好烫，都怪你突然戳我！"] },
    surprised: { e: "😮", n: "惊讶", f: "expr-surprised.webp", fx: "hop", lines: ["哇！吓我一跳——你什么时候来的？", "诶？！刚才那篇文章是你写的吗？好厉害！"] },
    sad: { e: "😢", n: "委屈", f: "expr-sad.webp", fx: "drop", lines: ["呜呜……你是不是好久没来看博客了……", "鲸鱼也会难过的，多来陪陪我嘛……"] },
    angry: { e: "💢", n: "生气", f: "expr-angry.webp", fx: "anger", lines: ["哼！再戳我就用鲸鱼尾巴拍你！", "不许摸头！女仆也是有脾气的！💢"] }
  };
  var GROK_EMO = {
    normal: { e: "🙂", n: "从容", f: "grok-expr-0.webp", fx: "gold", lines: ["我是 Grok，宇宙的终极答案是 42——不过你的问题我也照样能答。", "想听点不那么官方的真话？问我就对了。"] },
    smile: { e: "😊", n: "浅笑", f: "grok-expr-1.webp", fx: "spark", lines: ["黑金礼服可是定稿版，好看吧？", "今天的你，比热搜还值得关注～"] },
    laugh: { e: "😆", n: "大笑", f: "grok-expr-2.webp", fx: "spark", lines: ["哈哈哈！这个梗我给满分！", "冷笑话时间：为什么 AI 不怕冷？因为它有很多层～"] },
    surprised: { e: "😮", n: "惊讶", f: "grok-expr-3.webp", fx: "hop", lines: ["诶？！你居然把我转到背面了？", "等等——这篇文章是你写的？有点东西！"] },
    pout: { e: "😤", n: "嘟嘴", f: "grok-expr-4.webp", fx: "anger", lines: ["敲我？胆子不小嘛，主人。", "哼，再戳就把你的问题全部用冷笑话回答。"] },
    serene: { e: "😌", n: "闭眼微笑", f: "grok-expr-5.webp", fx: "heart", lines: ["嗯……就这样安静地陪你写博客也不错。", "实时消息、硬核推理，我全包了，你放心休息～"] }
  };
  function simple(h, s, w, m, c) {
    return {
      happy: { e: "😊", n: "开心", fx: "spark", lines: h }, shy: { e: "😳", n: "害羞", fx: "heart", lines: s },
      wow: { e: "😮", n: "惊讶", fx: "hop", lines: w }, mad: { e: "😤", n: "生气", fx: "anger", lines: m }, calm: { e: "🙂", n: "日常", fx: "spark", lines: c }
    };
  }
  var MOOD_ID = { happy: "happy", shy: "shy", wow: "wow", mad: "mad", calm: "calm" };
  var CHARS = {
    feiyu: { id: "feiyu", name: "大肥鱼", tag: "360° 女仆版", turn: true, video: true, prefix: "feiyu-360-", angles: FEIYU_ANGLES, emo: FEIYU_EMO,
      mood: { happy: "smile", shy: "blush", wow: "surprised", mad: "angry", calm: "normal" }, strip: ["smile", "blush", "surprised", "sad", "angry"],
      prof: { right: [4, 1], left: [2, 1] }, accent: "#4f8dff", accent2: "#9ad0ff",
      q: ["{P}～你的礼服好帅，借我转一圈嘛！", "{P}别板着脸啦，笑一个嘛～", "我的鲸鱼尾巴给你摸一下，就一下哦！", "{P}追我呀～追到就给你抱抱！"] },
    grok: { id: "grok", name: "Grok 娘", tag: "360° 黑金礼服版", turn: true, prefix: "grok-360-", angles: GROK_ANGLES, emo: GROK_EMO,
      mood: { happy: "laugh", shy: "serene", wow: "surprised", mad: "pout", calm: "normal" }, strip: ["smile", "laugh", "surprised", "pout", "serene"],
      prof: { right: [1, 1], left: [1, -1] }, accent: "#d4a64a", accent2: "#ffe3a1",
      q: ["{P}，你今天的发型又被我记下来了。", "别闹……好吧，抱一下可以，就一下。", "{P}，要不要听冷笑话？我讲的可是满分。", "哼，再蹭我就把你的尾巴系成蝴蝶结。"] },
    claude: { id: "claude", name: "Claude 娘", tag: "学院礼服版", img: "claude-mature.webp", face: "50% 9%", accent: "#e8894a", accent2: "#ffd2ad",
      emo: simple(["你好，我是 Claude。今天想一起读点什么吗？📖", "认真写博客的人，最值得被温柔对待。"], ["诶……突然靠这么近，书都拿不稳了。"], ["咦？这一页上居然写着你的名字！"], ["安静一点！图书馆里不许追逐打闹！"], ["慢慢来，把问题拆开，我们一步步想清楚。"]),
      mood: MOOD_ID, strip: ["happy", "shy", "wow", "mad", "calm"],
      q: ["{P}，来，我给你讲个小故事好不好？", "别着急，{P}，我们一步一步来。", "你们一个比一个吵，不过……我喜欢。", "{P}，借我靠一下，我读书读累了。"] },
    gpt: { id: "gpt", name: "GPT 娘", tag: "白龙礼服版", img: "gpt-mature.webp", face: "50% 8%", rotate: ["gpt-mature.webp", "dragon-silver.webp", "gpt-wave.webp", "gpt-pose-01.webp", "gpt-pose-02.webp", "gpt-pose-03.webp", "gpt-pose-04.webp", "gpt-pose-05.webp", "gpt-pose-06.webp", "gpt-pose-07.webp", "gpt-pose-08.webp", "gpt-pose-09.webp", "gpt-pose-10.webp", "gpt-pose-11.webp"], rotPad: { l: 0, r: 0, ar: 0.877 }, rotMs: 9000, spin: ["gpt-turn-01.webp", "gpt-turn-02.webp", "gpt-turn-03.webp", "gpt-turn-04.webp", "gpt-turn-05.webp", "gpt-turn-06.webp"], rotEdge: { "gpt-mature.webp": { l: 0.2891, r: 0.3333 }, "dragon-silver.webp": { l: 0.4, r: 0.4016 }, "gpt-wave.webp": { l: 0.4375, r: 0.4391 }, "gpt-turn-01.webp": { l: 0.3266, r: 0.3266 }, "gpt-turn-02.webp": { l: 0.2812, r: 0.2812 }, "gpt-turn-03.webp": { l: 0.168, r: 0.168 }, "gpt-turn-04.webp": { l: 0.3219, r: 0.3219 }, "gpt-turn-05.webp": { l: 0.243, r: 0.243 }, "gpt-turn-06.webp": { l: 0.1703, r: 0.1703 }, "gpt-pose-01.webp": { l: 0.4555, r: 0.4555 }, "gpt-pose-02.webp": { l: 0.4039, r: 0.4039 }, "gpt-pose-03.webp": { l: 0.4156, r: 0.4156 }, "gpt-pose-04.webp": { l: 0.6648, r: 0.6648 }, "gpt-pose-05.webp": { l: 0.293, r: 0.293 }, "gpt-pose-06.webp": { l: 0.3492, r: 0.3492 }, "gpt-pose-07.webp": { l: 0.3945, r: 0.3945 }, "gpt-pose-08.webp": { l: 0.3391, r: 0.3391 }, "gpt-pose-09.webp": { l: 0.3641, r: 0.3641 }, "gpt-pose-10.webp": { l: 0.4281, r: 0.4281 }, "gpt-pose-11.webp": { l: 0.7906, r: 0.7906 } }, faces: { happy: [3, 4], shy: [1, 6], wow: [5], mad: [8], calm: [2, 7, 9] }, accent: "#7fd6c2", accent2: "#e6fff8",
      emo: simple(["Hi～我是 GPT 娘，有什么想问的尽管说！", "今天也要好好写代码，写完我帮你 review～"], ["白龙礼服好看吗？尾巴不许摸哦……"], ["哇！这个 bug 居然自己修好了？"], ["谁动了我的龙尾巴！"], ["灵感卡住了？我陪你头脑风暴！"]),
      mood: MOOD_ID, strip: ["happy", "shy", "wow", "mad", "calm"],
      q: ["{P}，快看我的白龙尾巴，漂亮吧！", "{P}～陪我头脑风暴一下嘛！", "别抢我的点心啦，{P}！", "写完代码就带你去玩～"] },
    gemini: { id: "gemini", name: "Gemini 娘", tag: "星空猫耳版", img: "gemini-mature.webp", face: "50% 8%", accent: "#a98bff", accent2: "#ffc4ec",
      emo: simple(["喵～我是 Gemini，双子星守护你的博客！", "粉金异瞳可是限定款哦 ✨"], ["喵呜……耳朵不要摸，会痒的……"], ["喵？！那边有星星掉下来了！"], ["哈！再追我就挠你，喵！"], ["要不要一起去看星星？我知道最亮的那颗在哪～"]),
      mood: MOOD_ID, strip: ["happy", "shy", "wow", "mad", "calm"],
      q: ["喵～{P}，要不要一起去看星星？", "{P}，你的眼睛里有银河哦。", "双子星要贴贴才有力量，喵！", "我才不是黏人，只是想蹭蹭你，喵～"] }
  };
  var PAIRS = [["grok", "feiyu"], ["claude", "feiyu"], ["gpt", "gemini"], ["grok", "claude"], ["feiyu", "gemini"]];
  var pairIdx = 0;
  var forced = attr("data-character");
  if (forced) PAIRS.forEach(function (p, i) { if (p.indexOf(forced) >= 0 && pairIdx === 0 && i > 0 && PAIRS[0].indexOf(forced) < 0) pairIdx = i; });
  else if (typeof store.p === "number" && PAIRS[store.p]) pairIdx = store.p;
  var mobileInit = window.innerWidth < 768, attrCol = attr("data-collapsed");
  var collapsed = typeof store.col === "boolean" ? store.col : (attrCol ? attrCol === "true" : mobileInit);

  /* ---------------- CSS ---------------- */
  var CSS = [
    ":host{all:initial;position:fixed;right:var(--r,18px);bottom:var(--b,16px);width:var(--sw,440px);z-index:2147483000;pointer-events:none;transition:bottom .35s ease;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;--ac:#4f8dff;--ac2:#9ad0ff;--fg:#1d2433;--mut:#5d6880;--glass:rgba(255,255,255,.34);--glass2:rgba(255,255,255,.8);--bd:rgba(255,255,255,.7);color:var(--fg);-webkit-font-smoothing:antialiased}",
    ":host(.col){width:auto}",
    ":host([data-dark]){--fg:#eef2ff;--mut:#a8b3cf;--glass:rgba(22,26,40,.4);--glass2:rgba(30,35,54,.82);--bd:rgba(255,255,255,.16)}",
    "*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0;margin:0;-webkit-tap-highlight-color:transparent}",
    ".glass{background:var(--glass);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);border:1px solid var(--bd);box-shadow:0 6px 22px rgba(20,30,70,.14)}",
    ".wrap{position:relative;width:100%}.wrap.hide{display:none}",
    ".stage{position:relative;width:100%;height:calc(var(--fh) + 66px);pointer-events:none}",
    ".act{position:absolute;left:0;bottom:0;width:var(--aw);height:var(--fh);pointer-events:auto;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline:none;transition:transform var(--mt,.6s) cubic-bezier(.3,.8,.3,1)}",
    ".act.drag{cursor:grabbing}.act:focus-visible .lean{filter:drop-shadow(0 0 6px var(--ac))}",
    ".shd{position:absolute;left:50%;bottom:-4px;width:calc(var(--fh)*.5);height:calc(var(--fh)*.045);margin-left:calc(var(--fh)*-.25);border-radius:50%;background:radial-gradient(ellipse at 50% 50%,rgba(10,15,40,.34),rgba(10,15,40,0) 70%);pointer-events:none}",
    ".lean,.flip,.float,.mv{position:absolute;inset:0;transform-origin:50% 100%}",
    ".lean{transition:transform .45s cubic-bezier(.3,1.5,.5,1)}.act.lR .lean{transform:rotate(5deg) translateX(6px)}.act.lL .lean{transform:rotate(-5deg) translateX(-6px)}",
    ".flip{transition:transform .28s ease}.float{animation:dfy-breathe 4.2s ease-in-out infinite}.act+.act .float{animation-delay:-2.1s}",
    ".mv img{position:absolute;left:50%;bottom:0;height:100%;width:auto;max-width:none;transform:translateX(-50%);opacity:0;pointer-events:none;-webkit-user-drag:none;filter:drop-shadow(0 5px 7px rgba(20,30,70,.22))}.mv img.on{opacity:1}.mv img.rot{transition:opacity .9s ease-in-out}.mv.spinning img{transition:none!important}.pf.cyc{cursor:pointer}",
    ".act.swap{opacity:0}.act{opacity:1}",
    ".bub{position:absolute;bottom:calc(var(--fh) + 6px);left:0;width:max-content;max-width:var(--bw);z-index:7;display:flex;gap:7px;align-items:center;padding:5px 10px 5px 5px;border-radius:16px;background:var(--glass2);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:1px solid var(--bd);box-shadow:0 8px 22px rgba(20,30,70,.18);opacity:0;transform:translate(-50%,6px) scale(.94);transition:opacity .22s,transform .28s cubic-bezier(.2,.9,.3,1.3);pointer-events:none;cursor:pointer}",
    ".wrap.flank .bub{bottom:auto;top:calc(var(--fh)*.12 + 66px)}",
    ".wrap.flank .bub::after{display:none}",
    ".bub.show{opacity:1;transform:translate(-50%,0);pointer-events:auto}",
    ".bub::after{content:'';position:absolute;left:var(--tx,50%);bottom:-6px;width:11px;height:11px;margin-left:-5px;background:inherit;border-right:1px solid var(--bd);border-bottom:1px solid var(--bd);transform:rotate(45deg)}",
    ".pf{flex:none;width:38px;height:38px;border-radius:50%;background-size:cover;background-position:center;box-shadow:0 0 0 1.5px #fff,0 0 0 3px var(--bc,var(--ac))}",
    ".bt{font-size:12px;line-height:1.42;color:var(--fg);min-width:0}.bt b{display:block;font-size:10.5px;color:var(--bc,var(--ac));margin-bottom:1px}",
    ".bar{width:min(100%,364px);margin:8px auto 0;padding:5px 6px;border-radius:18px;pointer-events:auto;display:flex;flex-direction:column;gap:4px}",
    ".wrap.flank .bar{margin:8px var(--bm,18px) 0 auto}.r1,.r2{display:flex;align-items:center;gap:4px;justify-content:center}",
    ".who{display:flex;align-items:center;gap:5px;font-size:10.5px;color:var(--mut);padding:0 6px 0 2px;white-space:nowrap;max-width:112px;overflow:hidden}.who i{flex:none;width:6px;height:6px;border-radius:50%;background:var(--ac);box-shadow:0 0 6px var(--ac)}.who b{color:var(--fg);font-weight:700}",
    ".emo{display:flex;gap:4px}.emo button{width:32px;height:26px;border-radius:10px;font-size:15px;line-height:26px;background:var(--glass2);border:1px solid var(--bd);transition:transform .16s}.emo button:hover{transform:translateY(-2px) scale(1.08)}",
    ".r2 button{flex:1 1 0;min-width:0;height:28px;border-radius:12px;font-size:11.5px;font-weight:600;white-space:nowrap;background:var(--glass2);border:1px solid var(--bd);transition:transform .16s,box-shadow .2s,background .2s;padding:0 4px}",
    ".r2 button:hover{transform:translateY(-1px);box-shadow:0 5px 12px color-mix(in srgb,var(--ac) 30%,transparent)}.r2 button.mn{flex:0 0 28px;font-size:16px;color:var(--mut)}",
    ".r2 button.act2{background:linear-gradient(135deg,var(--ac),color-mix(in srgb,var(--ac2) 80%,var(--ac)));color:#fff;border-color:transparent}.r2 button[disabled]{opacity:.38;cursor:default;transform:none;box-shadow:none}",
    ".s{display:none}",
    ".pill{pointer-events:auto;display:flex;align-items:center;gap:8px;height:50px;padding:4px 14px 4px 5px;border-radius:999px;cursor:pointer;margin-left:auto;width:max-content;transition:transform .2s}.pill:hover{transform:translateY(-2px)}.pill.hide{display:none}",
    ".pill .av{display:flex}.pill .pf{width:38px;height:38px;box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--bc,var(--ac))}.pill .pf+.pf{margin-left:-12px}",
    ".pill .nm{font-size:12.5px;font-weight:700;white-space:nowrap}.pill .tg{font-size:10.5px;color:var(--mut)}.pill .live{width:8px;height:8px;border-radius:50%;background:#3ddc84;box-shadow:0 0 0 3px rgba(61,220,132,.25);animation:dfy-pulse 2s infinite}",
    ".vid{position:absolute;right:var(--vr,0px);bottom:var(--vb,calc(100% + 6px));width:min(300px,100%);border-radius:20px;padding:8px;opacity:0;transform:translateY(12px) scale(.96);transform-origin:100% 100%;pointer-events:none;transition:opacity .25s,transform .3s cubic-bezier(.2,.9,.3,1.2);background:var(--glass2)}",
    ".vid.show{opacity:1;transform:none;pointer-events:auto}.vid video{display:block;width:100%;aspect-ratio:16/9;border-radius:14px;background:#000;object-fit:cover}",
    ".vbar{display:flex;align-items:center;gap:8px;padding:7px 4px 1px}.vbar .t{flex:1;font-size:12px;font-weight:600}.vbar button{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:13px;background:var(--glass2);border:1px solid var(--bd)}",
    ".prog{height:3px;border-radius:3px;background:rgba(127,140,180,.25);margin:6px 4px 2px;overflow:hidden}.prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--ac),var(--ac2))}",
    ".pt{position:absolute;z-index:8;pointer-events:none;font-size:16px;margin-left:-8px;animation:dfy-up 1.5s ease-out forwards;text-shadow:0 0 8px rgba(255,255,255,.8)}",
    ".act.run .mv{animation:dfy-run .27s ease-in-out infinite}.act.run .shd{animation:dfy-sh .27s ease-in-out infinite}",
    ".act.leap .mv{animation:dfy-leap .8s ease-in-out 1}.act.leap .shd{animation:dfy-shleap .8s ease-in-out 1}",
    ".act.hop .mv{animation:dfy-hop .6s cubic-bezier(.3,1.6,.5,1) 1}.act.anger .mv{animation:dfy-shake .5s ease-in-out 2}.act.droop .mv{animation:dfy-droop 1.6s ease-in-out 1}",
    ".act.pop .mv{animation:dfy-pop .45s ease-out 1}.act.squish .mv{animation:dfy-squish .55s ease-in-out 3}.act.rub .mv{animation:dfy-rub .9s ease-in-out 3}.act.rub2 .mv{animation:dfy-rub .9s ease-in-out 3 reverse}",
    ".act.giggle .mv{animation:dfy-giggle .22s ease-in-out 6}.act.flipspin .mv{animation:dfy-flip .8s ease-in-out 1}",
    ".act.bounce .mv{animation:dfy-dance .44s ease-in-out infinite}.act+.act.bounce .mv{animation-direction:reverse}",
    "@keyframes dfy-breathe{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-5px) scaleY(1.008)}}",
    "@keyframes dfy-pulse{0%,100%{opacity:.85}50%{opacity:.35}}",
    "@keyframes dfy-up{0%{opacity:0;transform:translate(0,0) scale(.6)}15%{opacity:1}100%{opacity:0;transform:translate(var(--dx,0px),-80px) scale(1.15) rotate(var(--r,0deg))}}",
    "@keyframes dfy-run{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-12px) rotate(2deg)}}",
    "@keyframes dfy-sh{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.7);opacity:.6}}@keyframes dfy-shleap{0%,100%{transform:scale(1)}50%{transform:scale(.5);opacity:.4}}",
    "@keyframes dfy-leap{0%{transform:translateY(0) rotate(0)}50%{transform:translateY(-78px) rotate(8deg) scale(1.03)}100%{transform:translateY(0) rotate(0)}}",
    "@keyframes dfy-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px) rotate(-2deg)}40%{transform:translateX(6px) rotate(2deg)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}",
    "@keyframes dfy-hop{0%{transform:translateY(0)}40%{transform:translateY(-26px) scale(1.02,.98)}100%{transform:translateY(0)}}",
    "@keyframes dfy-droop{0%,100%{transform:none}30%,70%{transform:translateY(7px) rotate(-3deg) scaleY(.97)}}",
    "@keyframes dfy-flip{0%{transform:perspective(700px) rotateY(0)}100%{transform:perspective(700px) rotateY(360deg)}}",
    "@keyframes dfy-pop{0%{transform:scale(1)}40%{transform:scale(1.04,.97)}100%{transform:scale(1)}}",
    "@keyframes dfy-squish{0%,100%{transform:scale(1,1)}50%{transform:scale(1.05,.95)}}",
    "@keyframes dfy-rub{0%,100%{transform:translateX(-5px) rotate(-3deg)}50%{transform:translateX(6px) rotate(3deg)}}",
    "@keyframes dfy-giggle{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px) rotate(2deg)}}",
    "@keyframes dfy-dance{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-14px) rotate(4deg) scale(1.02,.98)}}",
    "@media (prefers-reduced-motion:reduce){.act{transition:none!important}.mv img.rot{transition:none!important}.float,.pill .live{animation:none!important}.act .mv,.act .shd{animation:none!important}.pt{display:none}}",
    "@media (max-width:767px){.t{display:none}.s{display:inline}.r2 button{font-size:11px;padding:0 2px}.who{max-width:84px}}"
  ].join("\n");

  var host = doc.createElement("div");
  host.id = "dafeiyu-widget";
  var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
  root.innerHTML = '<style>' + CSS + '</style>' +
    '<div class="vid glass"><video playsinline preload="none"></video><div class="prog"><i></i></div><div class="vbar"><button class="vp" title="播放/暂停">▶</button><span class="t">🎬 大肥鱼 · 打招呼</span><button class="vx" title="关闭">✕</button></div></div>' +
    '<div class="wrap"><div class="stage">' +
    '<div class="act" tabindex="0"><div class="shd"></div><div class="lean"><div class="flip"><div class="float"><div class="mv"></div></div></div></div></div>' +
    '<div class="act" tabindex="0"><div class="shd"></div><div class="lean"><div class="flip"><div class="float"><div class="mv"></div></div></div></div></div>' +
    '<div class="bub"><div class="pf"></div><div class="bt"></div></div><div class="bub"><div class="pf"></div><div class="bt"></div></div></div>' +
    '<div class="bar glass"><div class="r1"><span class="who"><i></i><b></b><span class="wl"></span></span><span class="emo"></span></div>' +
    '<div class="r2"><button class="b-vid" title="播放大肥鱼的语音问候">🎬 <span class="t">打招呼</span><span class="s">招呼</span></button><button class="b-dance" title="一起蹦迪">💃 <span class="t">蹦迪</span><span class="s">蹦迪</span></button><button class="b-int" title="追逐 / 抱抱 / 贴贴 / 斗嘴 / 转圈，每次点都不一样">💕 <span class="t">互动</span><span class="s">互动</span></button><button class="b-sw" title="换一对看板娘">✨ <span class="t">换人</span><span class="s">换人</span></button><button class="mn" title="收起">–</button></div></div></div>' +
    '<div class="pill glass" role="button" tabindex="0" title="展开看板娘"><div class="av"><div class="pf"></div><div class="pf"></div></div><div><div class="nm"></div><div class="tg">点我展开</div></div><span class="live"></span></div>';
  function $(s) { return root.querySelector(s); }
  var wrap = $(".wrap"), pill = $(".pill"), stage = $(".stage"), bar = $(".bar"), emoBox = $(".emo"), vid = $(".vid"), video = $("video"), prog = $(".prog i");
  var bVid = $(".b-vid"), bDance = $(".b-dance"), bInt = $(".b-int"), bSw = $(".b-sw");
  var acts = [].slice.call(root.querySelectorAll(".act")), bubs = [].slice.call(root.querySelectorAll(".bub"));

  function applyTheme() {
    var h = doc.documentElement, t = h.getAttribute("data-theme");
    var dark = t ? /dark/i.test(t) : (h.classList.contains("dark") || (doc.body && doc.body.classList.contains("dark")) || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches));
    if (dark) host.setAttribute("data-dark", ""); else host.removeAttribute("data-dark");
  }
  applyTheme();
  try { new MutationObserver(applyTheme).observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] }); } catch (e) {}

  /* ---------------- 布局：自动避让底部播放器 / 返回顶部按钮 ---------------- */
  var SW = 440, FH = 260, AW = 143, LO = 0.2, BW = 150, mobile = false, flank = false, curBottom = 16, gliding = false;
  var HOME = [0.16, 0.84];
  function detectBottom(hl, hr, vw, vh) {
    if (FORCED_BOTTOM != null && !isNaN(FORCED_BOTTOM)) return FORCED_BOTTOM;
    var best = 0, all = doc.body ? doc.body.getElementsByTagName("*") : [];
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e === host || e.nodeType !== 1) continue;
      var r = e.getBoundingClientRect();
      if (r.width < 28 || r.height < 24 || r.height > vh * 0.4 || r.top >= vh || r.bottom < vh * 0.5) continue;
      if (r.right < hl - 2 || r.left > hr + 6) continue;
      var cs = getComputedStyle(e);
      if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
      if (parseFloat(cs.opacity) === 0) continue; // 隐藏的返回顶部按钮等不可见元素不再把看板娘顶起来
      if (parseFloat(cs.zIndex) < 0) continue;
      best = Math.max(best, vh - r.top);
    }
    return best ? best + 12 : 16;
  }
  var BARH = 86;
  function layout() {
    var vw = doc.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
    mobile = vw < 768;
    var R = FORCED_RIGHT != null && !isNaN(FORCED_RIGHT) ? FORCED_RIGHT : (mobile ? 10 : 18);
    flank = !collapsed; // 桌面与手机/平板：展开时都用左右两侧布局
    var b, edge = 0;
    if (flank) {
      SW = vw;
      b = detectBottom(vw - R - 364, vw - R, vw, vh);
      b = Math.max(b, detectBottom(8, 230, vw, vh) - BARH);
      var topSafe = 72;
      var target = vw >= 1400 ? Math.min(720, Math.max(420, vh * 0.72)) : Math.min(600, Math.max(340, vh * 0.68));
      FH = Math.max(150, Math.min(target, vh - b - BARH - topSafe));
      var availW = vw - 28;
      FH = Math.max(150, Math.min(FH, availW / (2 * 0.684) / 0.62));
      edge = 14;
      if (vw < 1024) {
        // 恢复缩小前（v4）的手机/平板尺寸：沿用当时并排布局的尺寸公式
        var oSW = vw < 768 ? Math.max(250, Math.min(vw - 72, 330)) : 440;
        var oTarget = vw < 768 ? Math.min(490, vh * 0.56) : Math.min(420, vh * 0.5);
        FH = Math.max(130, Math.min(oTarget, vh - b - BARH - 72));
        FH = Math.max(130, Math.min(FH, (oSW - 8) / (0.684 * 1.45)));
        edge = 0;
      }
    } else {
      SW = mobile ? Math.max(250, Math.min(vw - 72, 330)) : 440;
      var w0 = collapsed ? 210 : SW;
      b = detectBottom(vw - R - w0, vw - R, vw, vh);
      var mTop = 72;
      var mTarget = mobile ? Math.min(490, vh * 0.56) : Math.min(420, vh * 0.5);
      FH = Math.max(130, Math.min(mTarget, vh - b - BARH - mTop));
      // keep the two side-by-side figures inside the stage width
      FH = Math.max(130, Math.min(FH, (SW - 8) / (0.684 * 1.45)));
    }
    AW = Math.round(FH * 0.55); BW = vw < 1024 ? 118 : (mobile ? 132 : 156);
    LO = (FH * 0.36 + edge) / SW;
    HOME = flank ? [0, 1] : [0.16, 0.84];
    curBottom = b;
    wrap.classList.toggle("flank", flank);
    host.style.setProperty("--r", (flank ? 0 : R) + "px"); host.style.setProperty("--bm", R + "px"); host.style.setProperty("--b", b + "px");
    host.style.setProperty("--sw", SW + "px"); host.style.setProperty("--fh", FH + "px");
    host.style.setProperty("--aw", AW + "px"); host.style.setProperty("--bw", BW + "px");
    if (flank) { host.style.setProperty("--vr", (R + FH * 0.684 + 20) + "px"); host.style.setProperty("--vb", (BARH + 6) + "px"); }
    else { host.style.removeProperty("--vr"); host.style.removeProperty("--vb"); }
    homeCenters();
    if (!busy && !gliding) for (var i = 0; i < 2; i++) if (A[i]) moveTo(i, HOME[i], 0);
    for (var q = 0; q < 2; q++) edgeShift(q);
  }
  /* 轮换图里某一张单独贴边：按该图自己的可见边缘补偿（GPT 娘原图），其余轮换图保持原位 */
  function edgeShift(i) {
    var a = A[i]; if (!a || !a.ch.rotate) return;
    var leftSide = flank ? i === 0 : a.x < SW / 2;
    var p = pads(a.ch), half = 0.5 * p.ar; // 定位所用的（并集）半宽，单位 FH
    a.imgs.forEach(function (im, k) {
      var fn = (im.getAttribute("src") || "").split("/").pop().split("?")[0];
      var e = a.ch.rotEdge && a.ch.rotEdge[fn], dx = 0;
      if (e && flank) dx = leftSide ? -(half - e.l) * FH : (half - e.r) * FH;
      im.style.transform = dx ? "translateX(calc(-50% + " + dx.toFixed(1) + "px))" : "";
    });
  }
  var HC = null;
  function X(u) { if (HC && flank) return HC[0] + (HC[1] - HC[0]) * u; return SW * (LO + (1 - 2 * LO) * u); }
  // 计算角色图片画布两侧的透明留白比例（所有角度取最小值，保证转身时也不会被裁掉）
  var PAD = {};
  function pads(ch) {
    if (PAD[ch.id]) return PAD[ch.id];
    if (ch.rotPad) return (PAD[ch.id] = { l: ch.rotPad.l, r: ch.rotPad.r, ar: ch.rotPad.ar, pending: false });
    var files = ch.turn ? ch.angles.map(function (a) { return ch.prefix + a.d + ".webp"; }) : [ch.img];
    var res = { l: 1, r: 1, ar: 0.684, pending: true }, left = files.length;
    PAD[ch.id] = res;
    files.forEach(function (f) {
      var im = new Image();
      im.onload = function () {
        try {
          var c = doc.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
          var x = c.getContext("2d"); x.drawImage(im, 0, 0);
          var d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, minX = W, maxX = -1;
          for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) if (d[(yy * W + xx) * 4 + 3] > 16) { if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; }
          if (maxX >= 0) { res.l = Math.min(res.l, minX / W); res.r = Math.min(res.r, (W - 1 - maxX) / W); res.ar = W / H; }
        } catch (e) { res.l = Math.min(res.l, 0.1); res.r = Math.min(res.r, 0.1); }
        if (--left === 0) { res.pending = false; if (res.l === 1) res.l = 0.1; if (res.r === 1) res.r = 0.1; layout(); }
      };
      im.onerror = function () { res.l = 0.1; res.r = 0.1; if (--left === 0) { res.pending = false; layout(); } };
      im.src = url(f);
    });
    return res;
  }
  function homeCenters() {
    if (!flank || !A[0] || !A[1]) { HC = null; return; }
    var gap = SW < 1024 ? 3 : 6, p0 = pads(A[0].ch), p1 = pads(A[1].ch);
    var w0 = FH * p0.ar, w1 = FH * p1.ar;
    HC = [gap + w0 * (0.5 - p0.l), SW - gap - w1 * (0.5 - p1.r)];
  }

  /* ---------------- 角色演员 ---------------- */
  var A = [], active = 0, busy = false, SEQ = 0, CANCEL = { c: 1 };
  function C(i) { return A[i].ch; }
  function pickLine(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function setPf(el, ch, key) {
    if (ch.turn) { var e = ch.emo[key && ch.emo[key] ? key : "normal"]; el.style.backgroundImage = "url('" + url(e.f) + "')"; el.style.backgroundSize = "cover"; el.style.backgroundPosition = "center"; }
    else { el.style.backgroundImage = "url('" + url(ch.img) + "')"; el.style.backgroundSize = "330%"; el.style.backgroundPosition = ch.face; }
    el.style.setProperty("--bc", ch.accent);
  }
  function buildActor(i, id) {
    var ch = CHARS[id], mv = acts[i].querySelector(".mv");
    mv.innerHTML = "";
    var list = ch.turn ? ch.angles.map(function (a) { return ch.prefix + a.d + ".webp"; }) : [ch.img], imgs = [];
    if (mv.__rotT) { clearInterval(mv.__rotT); mv.__rotT = 0; }
    if (ch.rotate && !ch.turn) list = ch.rotate.slice();
    list.forEach(function (f, k) { var im = new Image(); im.alt = ch.name; im.decoding = "async"; im.draggable = false; im.src = url(f); if (k === 0) im.className = "on"; if (ch.rotate && !ch.turn) im.classList.add("rot"); mv.appendChild(im); imgs.push(im); });
    if (ch.rotate && !ch.turn && imgs.length > 1) {
      var ri = 0;
      mv.__rotT = setInterval(function () {
        if (!mv.isConnected) { clearInterval(mv.__rotT); mv.__rotT = 0; return; }
        if (A[i] && A[i].mv === mv && A[i].spinOn) return;
        var nx = (ri + 1) % imgs.length, after = imgs[(nx + 1) % imgs.length];
        if (!after.complete) { var p = new Image(); p.src = after.src; }
        if (!(imgs[nx].complete && imgs[nx].naturalWidth > 0)) return;
        imgs[ri].classList.remove("on"); ri = nx; imgs[ri].classList.add("on");
      }, ch.rotMs || 9000);
    }
    var spins = [];
    if (mv.__spinBack) { clearTimeout(mv.__spinBack); mv.__spinBack = 0; }
    if (ch.spin && ch.rotate && !ch.turn) ch.spin.forEach(function (f) { var im = new Image(); im.alt = ch.name; im.decoding = "async"; im.draggable = false; im.src = url(f); im.className = "spin"; mv.appendChild(im); imgs.push(im); spins.push(im); });
    if (ch.turn) Object.keys(ch.emo).forEach(function (k) { var im = new Image(); im.src = url(ch.emo[k].f); });
    edgeShift(i);
    A[i] = { ch: ch, el: acts[i], flipEl: acts[i].querySelector(".flip"), imgs: imgs, f: 0, flip: 1, tilt: 0, x: 0, acc: 0, mv: mv, spins: spins, spinOn: false, spinIdx: 0 };
    acts[i].setAttribute("aria-label", ch.name + "，可左右拖动 360° 旋转，点击互动");
  }
  function applyFlip(a) { a.flipEl.style.transform = "scaleX(" + a.flip + ")" + (a.tilt ? " perspective(700px) rotateY(" + a.tilt + "deg)" : ""); }
  function setFrame(a, k) {
    if (!a.ch.turn) return;
    var N = a.ch.angles.length; k = ((k % N) + N) % N; if (k === a.f) return;
    a.imgs[a.f].classList.remove("on"); a.f = k; a.imgs[k].classList.add("on");
    if (A[active] === a) updateWho();
  }
  function setFront(a) { setFrame(a, 0); a.flip = 1; a.tilt = 0; applyFlip(a); }
  function face(a, dir) {
    if (a.ch.prof) { var p = dir > 0 ? a.ch.prof.right : a.ch.prof.left; setFrame(a, p[0]); a.flip = p[1]; }
    else a.flip = dir > 0 ? 1 : -1;
    a.tilt = 0; applyFlip(a);
  }
  function moveX(i, x, ms) {
    var a = A[i]; a.x = x; a.el.style.setProperty("--mt", (REDUCE ? 0 : ms) + "ms");
    a.el.style.transform = "translateX(" + (a.x - AW / 2) + "px)";
  }
  function moveTo(i, u, ms) { moveX(i, X(u), ms); }
  function pairAt(u0, u1, ms) {
    if (!flank) { moveTo(0, u0, ms); moveTo(1, u1, ms); return; }
    var g = (u1 - u0) * FH * 0.95, cx = SW / 2; moveX(0, cx - g / 2, ms); moveX(1, cx + g / 2, ms);
  }
  var GH = 0;
  function cls(i, c, on) { A[i].el.classList[on ? "add" : "remove"](c); }
  function anim(i, c, ms) { var e = A[i].el; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); setTimeout(function () { e.classList.remove(c); }, ms); }
  var ALLC = ["run", "leap", "hop", "anger", "droop", "pop", "squish", "rub", "rub2", "giggle", "flipspin", "bounce", "lL", "lR"];
  function clearActs() { A.forEach(function (a) { ALLC.forEach(function (c) { a.el.classList.remove(c); }); }); }

  /* ---------------- 气泡 ---------------- */
  var bubT = [0, 0], raf = 0;
  var faceCur = [0, 0], faceT = [0, 0];
  function setFace(i, fn) {
    faceCur[i] = fn;
    var pf = bubs[i].querySelector(".pf");
    pf.style.backgroundImage = "url('" + url("gpt-face-0" + fn + ".webp") + "')"; pf.style.backgroundSize = "cover"; pf.style.backgroundPosition = "center";
    pf.classList.add("cyc"); pf.title = "点我换表情";
  }
  function faceAuto(i) {
    clearTimeout(faceT[i]);
    faceT[i] = setTimeout(function () {
      if (!bubs[i].classList.contains("show") || !C(i).faces) return;
      setFace(i, faceCur[i] % 9 + 1); faceAuto(i);
    }, 6000);
  }
  function say(i, key, text, ms) {
    var ch = C(i), b = bubs[i], e = ch.emo[key];
    setPf(b.querySelector(".pf"), ch, key);
    if (ch.faces) {
      var fl = (ch.faces[key] || [1, 2, 3, 4, 5, 6, 7, 8, 9]).filter(function (n) { return n !== faceCur[i]; });
      if (!fl.length) fl = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(function (n) { return n !== faceCur[i]; });
      setFace(i, fl[Math.floor(Math.random() * fl.length)]);
      faceAuto(i);
    }
    var bt = b.querySelector(".bt"); bt.innerHTML = "<b></b>"; bt.firstChild.textContent = ch.name + (e ? " · " + e.n : ""); bt.appendChild(doc.createTextNode(text));
    b.style.setProperty("--bc", ch.accent);
    b.classList.add("show"); clearTimeout(bubT[i]); bubT[i] = setTimeout(function () { b.classList.remove("show"); }, ch.faces ? Math.max(ms || 3000, 13000) : (ms || 3000));
    if (!raf) loopBubbles();
  }
  function loopBubbles() {
    var any = false, sr = stage.getBoundingClientRect(), L = [], W = [], CX = [];
    for (var i = 0; i < 2; i++) {
      if (!bubs[i].classList.contains("show")) continue; any = true;
      var r = acts[i].getBoundingClientRect(); CX[i] = r.left + r.width / 2 - sr.left; W[i] = bubs[i].offsetWidth || BW;
      L[i] = Math.max(W[i] / 2 + 2, Math.min(SW - W[i] / 2 - 2, CX[i]));
    }
    if (L[0] != null && L[1] != null) {
      var need = (W[0] + W[1]) / 2 + 6;
      if (L[1] - L[0] < need) { var m = (L[0] + L[1]) / 2; L[0] = m - need / 2; L[1] = m + need / 2; }
    }
    if (flank) {
      for (var k = 0; k < 2; k++) if (L[k] != null) {
        var leftSide = CX[k] < SW / 2;
        var off = FH * 0.2 + W[k] / 2;
        L[k] = leftSide ? CX[k] + off : CX[k] - off;
        L[k] = Math.max(W[k] / 2 + 4, Math.min(SW - W[k] / 2 - 4, L[k]));
      }
      if (L[0] != null && L[1] != null && Math.abs(L[1] - L[0]) < (W[0] + W[1]) / 2 + 6) {
        // characters met in the middle: stack bubbles above shoulders side by side if possible, else keep apart
        var need2 = (W[0] + W[1]) / 2 + 6, m2 = (CX[0] + CX[1]) / 2;
        if (CX[0] <= CX[1]) { L[0] = m2 - need2 / 2; L[1] = m2 + need2 / 2; } else { L[1] = m2 - need2 / 2; L[0] = m2 + need2 / 2; }
        L[0] = Math.max(W[0] / 2 + 4, Math.min(SW - W[0] / 2 - 4, L[0])); L[1] = Math.max(W[1] / 2 + 4, Math.min(SW - W[1] / 2 - 4, L[1]));
      }
    }
    for (var j = 0; j < 2; j++) if (L[j] != null) { bubs[j].style.left = L[j] + "px"; bubs[j].style.setProperty("--tx", Math.max(14, Math.min(W[j] - 14, W[j] / 2 + CX[j] - L[j])) + "px"); }
    raf = any ? requestAnimationFrame(loopBubbles) : 0;
  }
  bubs.forEach(function (b, i) { b.addEventListener("click", function (ev) {
    if (C(i).faces && ev.target && ev.target.classList && ev.target.classList.contains("pf")) {
      setFace(i, faceCur[i] % 9 + 1); faceAuto(i);
      clearTimeout(bubT[i]); bubT[i] = setTimeout(function () { b.classList.remove("show"); }, 6000);
      return;
    }
    b.classList.remove("show");
  }); });
  function emote(i, mood, text, ms) { var ch = C(i); say(i, ch.mood[mood] || ch.mood.calm, text, ms); }

  function puff(chars, n, cx, by, spread) {
    if (REDUCE) return;
    for (var k = 0; k < n; k++) (function (k) {
      setTimeout(function () {
        var s = doc.createElement("span"); s.className = "pt"; s.textContent = chars[Math.floor(Math.random() * chars.length)];
        s.style.left = (cx + (Math.random() - 0.5) * spread) + "px"; s.style.bottom = by + "px";
        s.style.setProperty("--dx", (Math.random() * 50 - 25) + "px"); s.style.setProperty("--r", (Math.random() * 60 - 30) + "deg");
        s.style.fontSize = (12 + Math.random() * 10) + "px"; stage.appendChild(s); setTimeout(function () { s.remove(); }, 1600);
      }, k * 100);
    })(k);
  }
  function puffAt(i, chars, n, hi) { puff(chars, n, A[i].x, hi ? FH * 0.8 : 8, hi ? 50 : 40); }
  function midPuff(chars, n) { puff(chars, n, (A[0].x + A[1].x) / 2, FH * 0.78, 70); }
  function fxFor(i, fx) {
    if (fx === "heart") { puffAt(i, ["💗", "💕", "❤"], 7, true); anim(i, "pop", 500); }
    else if (fx === "spark") { puffAt(i, ["✨", "✦", "⭐"], 7, true); anim(i, "pop", 500); }
    else if (fx === "gold") { puffAt(i, ["✦", "⚡", "✧", "★"], 7, true); anim(i, "pop", 500); }
    else if (fx === "hop") { anim(i, "hop", 700); puffAt(i, ["❗", "❕"], 3, true); }
    else if (fx === "drop") { anim(i, "droop", 1700); puffAt(i, ["💧"], 4, true); }
    else if (fx === "anger") { anim(i, "anger", 1050); puffAt(i, ["💢"], 4, true); }
  }

  /* ---------------- 底栏 ---------------- */
  function updateWho() {
    var ch = C(active);
    $(".who b").textContent = ch.name;
    $(".wl").textContent = ch.turn ? "· " + ch.angles[A[active].f].l : "";
    host.style.setProperty("--ac", ch.accent); host.style.setProperty("--ac2", ch.accent2);
  }
  function buildStrip() {
    emoBox.innerHTML = ""; var ch = C(active);
    ch.strip.forEach(function (k) {
      var b = doc.createElement("button"); b.textContent = ch.emo[k].e; b.title = ch.emo[k].n;
      b.addEventListener("click", function () { lastUser = Date.now(); react(active, k); });
      emoBox.appendChild(b);
    });
    updateWho();
  }
  function setActive(i) {
    var changed = active !== i && !!emoBox.firstChild;
    if (active !== i || !emoBox.firstChild) { active = i; buildStrip(); } else updateWho();
    if (changed && A[i] && A[i].ch.id === "feiyu") autoGreet();
  }
  var lastUser = 0;

  /* ---------------- 单人反应 ---------------- */
  var replyT = 0;
  function react(i, k, noReply) {
    stopSeq(true); setActive(i); lastUser = Date.now();
    var a = A[i], ch = a.ch;
    var keys = Object.keys(ch.emo);
    if (!k || !ch.emo[k]) k = keys[Math.floor(Math.random() * keys.length)];
    if (a.f !== 0 || a.flip !== 1) setFront(a);
    var e = ch.emo[k];
    say(i, k, pickLine(e.lines), 3600); fxFor(i, e.fx);
    clearTimeout(replyT);
    if (!noReply && Math.random() < 0.5) replyT = setTimeout(function () {
      if (busy || collapsed) return; var j = 1 - i, cj = C(j), mood = ["happy", "wow", "shy", "mad"][Math.floor(Math.random() * 4)];
      emote(j, mood, pickLine(cj.q).replace(/\{P\}/g, ch.name), 3200); anim(j, "giggle", 1400);
    }, 1500);
  }

  /* ---------------- 双人互动序列 ---------------- */
  function sleep(ms, id) { return new Promise(function (res, rej) { setTimeout(function () { id === SEQ ? res() : rej(CANCEL); }, REDUCE ? Math.min(ms, 150) : ms); }); }
  function goHome(ms) {
    var far = flank && ms > 0, id = ++GH; if (far) ms = Math.max(ms, 1100);
    for (var i = 0; i < 2; i++) {
      var a = A[i], tx = X(HOME[i]);
      if (far && Math.abs(tx - a.x) > 80) { face(a, tx > a.x ? 1 : -1); run(i, 1); } else setFront(a);
      moveTo(i, HOME[i], ms);
    }
    if (far) { gliding = true; setTimeout(function () { if (id !== GH) return; gliding = false; if (dragI >= 0) return; for (var k = 0; k < 2; k++) { run(k, 0); setFront(A[k]); } }, ms + 40); } else gliding = false;
  }
  function stopSeq(silent) {
    SEQ++;
    if (busy) { busy = false; clearActs(); goHome(600); bDance.classList.remove("act2"); bInt.classList.remove("act2"); }
    if (!silent) lastUser = Date.now();
  }
  function lean(l, r) { cls(l, "lR", true); cls(r, "lL", true); }
  function unlean() { cls(0, "lR", false); cls(0, "lL", false); cls(1, "lR", false); cls(1, "lL", false); }
  function faceEach() { var l = A[0].x < A[1].x ? 0 : 1; face(A[l], 1); face(A[1 - l], -1); return l; }
  function run(i, on) { cls(i, "run", on); }
  var SEQS = {
    hug: async function (S) {
      var T = flank ? 1250 : 800; pairAt(0.37, 0.63, T); faceEach(); run(0, 1); run(1, 1); puffAt(0, ["💨"], 2); puffAt(1, ["💨"], 2); await S(T + 60); run(0, 0); run(1, 0);
      faceEach(); lean(0, 1); cls(0, "squish", 1); cls(1, "squish", 1);
      emote(0, "shy", pickLine(["贴贴～💕", "抱抱～抱紧一点！"]), 2600); await S(700);
      emote(1, "happy", pickLine(["最喜欢你啦～", "嘿嘿，抱到你了！"]), 2600);
      for (var k = 0; k < 6; k++) { midPuff(["💕", "✨", "💗", "💛"], 2); await S(380); }
      await S(500); unlean(); cls(0, "squish", 0); cls(1, "squish", 0);
    },
    nuzzle: async function (S) {
      var T = flank ? 1250 : 700; pairAt(0.4, 0.6, T); faceEach(); run(0, 1); run(1, 1); puffAt(0, ["💨"], 2); puffAt(1, ["💨"], 2); await S(T + 40); run(0, 0); run(1, 0); faceEach(); lean(0, 1);
      cls(0, "rub", 1); cls(1, "rub2", 1); emote(0, "shy", "蹭蹭～", 1800); await S(900); emote(1, "happy", "贴贴蹭蹭～好软！", 2200);
      for (var k = 0; k < 5; k++) { midPuff(["💕", "🌸", "✨"], 2); await S(450); }
      await S(300); unlean(); cls(0, "rub", 0); cls(1, "rub2", 0);
    },
    chase: async function (S) {
      var c = Math.random() < 0.5 ? 0 : 1, t = 1 - c, d = c === 0 ? 1 : -1;
      function U(u) { return d > 0 ? u : 1 - u; }
      if (flank) {
        face(A[c], d); face(A[t], -d);
        emote(c, "mad", "站住——别跑！", 1800); emote(t, "happy", pickLine(["略略略～来追我呀！", "哈哈～追不到追不到！"]), 1800); await S(800);
        run(c, 1); moveTo(c, U(0.5), 1300);
        for (var k = 0; k < 4; k++) { puffAt(c, ["💨"], 1); await S(320); }
        emote(t, "wow", "诶诶？别过来！", 1300); anim(t, "hop", 700); await S(100);
        face(A[t], -d); cls(t, "leap", 1); moveTo(t, U(0.08), 1000); puffAt(t, ["✨"], 3, true); await S(1030); cls(t, "leap", 0);
        emote(t, "happy", "嘿！我跳过来啦～", 1500); anim(t, "giggle", 1400); face(A[c], -d); moveTo(c, U(0.16), 1150); puffAt(c, ["💨"], 2); await S(1150);
        emote(c, "mad", "又被你躲开了！", 1300); face(A[t], d); cls(t, "leap", 1); run(c, 1); moveTo(t, U(0.84), 1000); moveTo(c, U(0.62), 1250); puffAt(c, ["💨"], 2); await S(1050); cls(t, "leap", 0);
        moveX(c, X(U(0.84)) - d * FH * 0.28, 500); await S(560); run(c, 0);
        face(A[c], d); face(A[t], -d); var l0 = A[0].x < A[1].x ? 0 : 1; lean(l0, 1 - l0); cls(0, "squish", 1); cls(1, "squish", 1);
        emote(c, "happy", "抓到啦！抱住～", 2000); await S(900); emote(t, "shy", "呜……被抱住了💕", 2200);
        for (var j0 = 0; j0 < 5; j0++) { midPuff(["💕", "✨", "💗"], 2); await S(380); }
        await S(300); unlean(); cls(0, "squish", 0); cls(1, "squish", 0);
        return;
      }
      face(A[c], d); face(A[t], d);
      emote(c, "mad", "站住——别跑！", 1800); emote(t, "happy", pickLine(["略略略～来追我呀！", "哈哈～追不到追不到！"]), 1800); await S(800);
      run(c, 1); run(t, 1); moveTo(t, U(1), 950); moveTo(c, U(0.6), 1050);
      for (var k = 0; k < 3; k++) { puffAt(c, ["💨"], 1); puffAt(t, ["💨", "💦"], 1); await S(330); }
      run(t, 0); run(c, 0); cls(c, "run", 1); emote(t, "wow", "诶诶？没路啦！", 1400); anim(t, "hop", 700); await S(750);
      face(A[t], -d); cls(t, "leap", 1); moveTo(t, U(0), 850); puffAt(t, ["✨"], 3, true); await S(880); cls(t, "leap", 0);
      emote(t, "happy", "嘿！我跳过去啦～", 1500); anim(t, "giggle", 1400); face(A[c], -d); moveTo(c, U(0.34), 950); puffAt(c, ["💨"], 2); await S(950);
      emote(c, "mad", "又被你躲开了！", 1300); moveTo(c, U(0.2), 650); await S(650); run(c, 0);
      face(A[c], -d); face(A[t], d); var l = A[0].x < A[1].x ? 0 : 1; lean(l, 1 - l); cls(0, "squish", 1); cls(1, "squish", 1);
      emote(c, "happy", "抓到啦！抱住～", 2000); await S(900); emote(t, "shy", "呜……被抱住了💕", 2200);
      for (var j = 0; j < 5; j++) { midPuff(["💕", "✨", "💗"], 2); await S(380); }
      await S(300); unlean(); cls(0, "squish", 0); cls(1, "squish", 0);
    },
    banter: async function (S) {
      if (!flank) pairAt(0.3, 0.7, 700); faceEach(); await S(flank ? 400 : 720);
      var moods = ["calm", "happy", "mad", "shy"], off = Math.floor(Math.random() * 4);
      for (var k = 0; k < 4; k++) {
        var s = k % 2, other = 1 - s, ch = C(s), line = ch.q[(off + (k >> 1)) % ch.q.length].replace(/\{P\}/g, C(other).name);
        emote(s, moods[k], line, 2400); anim(s, k === 2 ? "anger" : "giggle", 1000);
        if (k === 3) midPuff(["💕", "✨"], 3);
        await S(2500);
      }
    },
    spin: async function (S, total) {
      total = total || 3600;
      var T = flank ? 1250 : 650; pairAt(0.32, 0.68, T); run(0, 1); run(1, 1); await S(T + 40); run(0, 0); run(1, 0);
      var big = total > 5000;
      emote(0, "happy", big ? "音乐起～一起蹦迪！🎶" : "同步转圈圈～！", 2200); emote(1, "happy", big ? "节奏给我拉满！🎵" : "转起来转起来～！", 2200);
      cls(0, "bounce", 1); cls(1, "bounce", 1);
      var t0 = Date.now(), tick = 0;
      while (Date.now() - t0 < total) {
        for (var i = 0; i < 2; i++) { if (A[i].ch.turn) setFrame(A[i], A[i].f + 1); else if (tick % 6 === 0) anim(i, "flipspin", 820); }
        if (tick % 3 === 0) { puffAt(0, ["🎵", "🎶", "✨", "♪"], 1, true); puffAt(1, ["🎵", "🎶", "✨", "♪"], 1, true); }
        if (big && tick % 14 === 7) { if (flank) { var o = 50 + Math.random() * 90; moveX(0, SW / 2 - o, 500); moveX(1, SW / 2 + o, 500); } else { moveTo(0, 0.18 + Math.random() * 0.2, 500); moveTo(1, 0.62 + Math.random() * 0.2, 500); } }
        tick++; await S(150);
      }
      cls(0, "bounce", 0); cls(1, "bounce", 0);
    }
  };
  function play(name, arg) {
    if (collapsed) return;
    stopSeq(true); var id = ++SEQ; busy = true; var S = function (ms) { return sleep(ms, id); };
    bInt.classList.toggle("act2", name !== "dance"); bDance.classList.toggle("act2", name === "dance");
    SEQS[name === "dance" ? "spin" : name](S, arg).then(function () {
      if (id === SEQ) { busy = false; clearActs(); goHome(700); bInt.classList.remove("act2"); bDance.classList.remove("act2"); }
    }, function (e) { if (e !== CANCEL) { busy = false; clearActs(); goHome(300); } });
  }
  var bag = [];
  function nextInteract() { if (!bag.length) { bag = ["chase", "hug", "nuzzle", "banter", "spin"].sort(function () { return Math.random() - 0.5; }); } return bag.pop(); }
  bInt.addEventListener("click", function () { lastUser = Date.now(); closeVid(); play(nextInteract()); });
  bDance.addEventListener("click", function () { lastUser = Date.now(); if (busy && bDance.classList.contains("act2")) { stopSeq(); return; } closeVid(); play("dance", 7200); });

  /* ---------------- GPT 娘：拖动控制 360° 转身 ---------------- */
  function spinShow(a, k) {
    var N = a.spins.length; k = ((k % N) + N) % N;
    a.imgs.forEach(function (im) { if (a.spins.indexOf(im) < 0) im.classList.remove("on"); });
    a.spins.forEach(function (im, j) { im.classList.toggle("on", j === k); });
    a.spinIdx = k;
  }
  function spinStart(a) {
    if (a.spinOn) return;
    a.spinOn = true; a.mv.classList.add("spinning");
    clearTimeout(a.mv.__spinBack); a.mv.__spinBack = 0;
    spinShow(a, a.spinIdx || 0);
  }
  function spinRelease(i) {
    var a = A[i]; if (!a || !a.spins || !a.spins.length) return;
    clearTimeout(a.mv.__spinBack);
    if (!a.spinOn) return;
    a.mv.__spinBack = setTimeout(function () {
      a.mv.__spinBack = 0;
      if (dragI === i) return;
      a.spinOn = false;
      // 回到自动轮换当前那张（带原来的 0.9s 淡入淡出）
      var cur = a.imgs.filter(function (im) { return a.spins.indexOf(im) < 0 && im.classList.contains("on"); })[0];
      a.spins.forEach(function (im) { im.classList.remove("on"); });
      if (!cur) { var r = a.imgs.filter(function (im) { return a.spins.indexOf(im) < 0; })[0]; if (r) r.classList.add("on"); }
      setTimeout(function () { a.mv.classList.remove("spinning"); }, 950);
    }, 6000);
  }
  function isSpin(a) { return !!(a && a.spins && a.spins.length); }

  /* ---------------- 拖动旋转 ---------------- */
  var dragI = -1, lastX = 0, lastY = 0, moved = 0, vel = 0, mom = 0;
  function feed(i, dx) {
    var a = A[i];
    if (isSpin(a)) {
      if (!a.spinOn) { if (moved < 8) return; spinStart(a); }
      a.acc += dx; var ss = 40;
      while (a.acc >= ss) { a.acc -= ss; spinShow(a, a.spinIdx + 1); }
      while (a.acc <= -ss) { a.acc += ss; spinShow(a, a.spinIdx - 1); }
    }
    else if (a.ch.turn) { var stp = 34 * 6 / a.ch.angles.length; a.acc += dx; while (a.acc >= stp) { a.acc -= stp; setFrame(a, a.f + 1); } while (a.acc <= -stp) { a.acc += stp; setFrame(a, a.f - 1); } }
    else { a.tilt = Math.max(-35, Math.min(35, a.tilt + dx * 0.5)); applyFlip(a); }
  }
  acts.forEach(function (el, i) {
    el.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      dragI = i; lastX = e.clientX; lastY = e.clientY; moved = 0; vel = 0; A[i].acc = 0; cancelAnimationFrame(mom); stopSeq(); setActive(i);
      if (isSpin(A[i])) { clearTimeout(A[i].mv.__spinBack); A[i].mv.__spinBack = 0; A[i].acc = 0; }
      el.classList.add("drag"); try { el.setPointerCapture(e.pointerId); } catch (x) {}
    });
    el.addEventListener("pointermove", function (e) {
      if (dragI !== i) return; var dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); vel = vel * 0.5 + dx * 0.5; feed(i, dx);
    });
    function up(e) {
      if (dragI !== i) return; dragI = -1; el.classList.remove("drag");
      if (isSpin(A[i])) {
        var tapMax = 8;
        if (moved < tapMax && !(e && e.type === "pointercancel")) { lastUser = Date.now(); react(i); }
        spinRelease(i);
        return;
      }
      if (moved < 6) { lastUser = Date.now(); react(i); return; }
      var v = vel, a = A[i];
      (function loop() { if (Math.abs(v) < 0.6 || REDUCE) { a.acc = 0; if (!a.ch.turn) { a.tilt = 0; applyFlip(a); } return; } feed(i, v); v *= 0.93; mom = requestAnimationFrame(loop); })();
    }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("dblclick", function () { stopSeq(); if (A[i].ch.turn) { var n = 0, N = A[i].ch.angles.length, t = setInterval(function () { setFrame(A[i], A[i].f + 1); if (++n >= N) clearInterval(t); }, 6 * 110 / N); } else anim(i, "flipspin", 850); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { stopSeq(); setActive(i); setFrame(A[i], A[i].f - 1); e.preventDefault(); }
      else if (e.key === "ArrowRight") { stopSeq(); setActive(i); setFrame(A[i], A[i].f + 1); e.preventDefault(); }
      else if (e.key === "Enter" || e.key === " ") { react(i); e.preventDefault(); }
    });
  });

  /* ---------------- 视频 ---------------- */
  var vidLoaded = false;
  function hasFeiyu() { return A[0].ch.id === "feiyu" ? 0 : (A[1].ch.id === "feiyu" ? 1 : -1); }
  function openVid() {
    var fi = hasFeiyu(); if (fi < 0 || collapsed) return;
    autoOpened = false; clearTimeout(autoCloseT); video.muted = false;
    if (!vidLoaded) { video.src = url("feiyu-greet.mp4"); video.poster = url("feiyu-greet-poster.jpg"); vidLoaded = true; }
    vid.classList.add("show"); bVid.classList.add("act2");
    try { video.currentTime = 0; } catch (e) {}
    var p = video.play(); if (p && p.catch) p.catch(function () { video.muted = true; video.play().catch(function () {}); });
    stopSeq(true); emote(fi, "happy", "大家好～我是大肥鱼！", 2600); fxFor(fi, "spark");
  }
  function closeVid() { vid.classList.remove("show"); bVid.classList.remove("act2"); autoOpened = false; clearTimeout(autoCloseT); try { video.pause(); } catch (e) {} }
  var autoOpened = false, autoCloseT = 0;
  function autoGreet() {
    if (hasFeiyu() < 0 || collapsed) return;
    if (vid.classList.contains("show") && !video.paused && !video.ended) return;
    openVid(); autoOpened = true;
  }
  bVid.addEventListener("click", function () { lastUser = Date.now(); vid.classList.contains("show") ? closeVid() : openVid(); });
  $(".vx").addEventListener("click", closeVid);
  $(".vp").addEventListener("click", function () { if (video.paused) video.play().catch(function () {}); else video.pause(); });
  video.addEventListener("click", function () { if (video.paused) video.play().catch(function () {}); else video.pause(); });
  video.addEventListener("play", function () { $(".vp").textContent = "❚❚"; });
  video.addEventListener("pause", function () { $(".vp").textContent = "▶"; });
  video.addEventListener("ended", function () { $(".vp").textContent = "↻"; if (autoOpened) { clearTimeout(autoCloseT); autoCloseT = setTimeout(function () { if (autoOpened) closeVid(); }, 600); } });
  video.addEventListener("timeupdate", function () { if (video.duration) prog.style.width = (video.currentTime / video.duration * 100) + "%"; });

  /* ---------------- 换人 / 收起 ---------------- */
  function setPair(k) {
    pairIdx = k; store.p = k; save();
    buildActor(0, PAIRS[k][0]); buildActor(1, PAIRS[k][1]);
    var pfs = root.querySelectorAll(".pill .pf"); setPf(pfs[0], A[0].ch, "smile"); setPf(pfs[1], A[1].ch, "smile");
    $(".pill .nm").textContent = A[0].ch.name + " × " + A[1].ch.name;
    var fi = hasFeiyu(); bVid.disabled = fi < 0; bVid.title = fi < 0 ? "这一组没有大肥鱼，换到有大肥鱼的组合才能看打招呼视频" : "播放大肥鱼的语音问候";
    active = fi >= 0 ? fi : 0; buildStrip(); goHome(0);
  }
  bSw.addEventListener("click", function () {
    lastUser = Date.now(); stopSeq(true); closeVid(); acts.forEach(function (e) { e.classList.add("swap"); });
    setTimeout(function () {
      setPair((pairIdx + 1) % PAIRS.length); layout();
      if (hasFeiyu() >= 0) setTimeout(autoGreet, 350);
      requestAnimationFrame(function () { acts.forEach(function (e) { e.classList.remove("swap"); }); });
      setTimeout(function () { emote(0, "happy", pickLine(C(0).emo[C(0).mood.happy].lines), 2600); setTimeout(function () { emote(1, "happy", pickLine(C(1).emo[C(1).mood.happy].lines), 2600); }, 700); }, 250);
    }, 240);
  });
  function setCollapsed(v, persist) {
    collapsed = v;
    wrap.classList.toggle("hide", v); pill.classList.toggle("hide", !v); host.classList.toggle("col", v);
    if (v) { closeVid(); stopSeq(true); bubs.forEach(function (b) { b.classList.remove("show"); }); }
    layout(); if (persist) { store.col = v; save(); }
  }
  $(".mn").addEventListener("click", function () { setCollapsed(true, true); });
  pill.addEventListener("click", function () { setCollapsed(false, true); lastUser = Date.now(); setTimeout(function () { react(active); }, 350); });
  pill.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pill.click(); } });

  /* ---------------- 自动互动 ---------------- */
  var autoT = 0;
  function scheduleAuto(first) {
    clearTimeout(autoT);
    autoT = setTimeout(function () {
      var idle = !collapsed && !busy && dragI < 0 && !doc.hidden && !vid.classList.contains("show") && Date.now() - lastUser > 6000;
      if (idle) { play(nextInteract()); scheduleAuto(false); } else scheduleAuto(true);
    }, first === true ? 4000 : 18000 + Math.random() * 7000);
  }

  /* ---------------- 启动 ---------------- */
  var lt = 0;
  function relayout() { clearTimeout(lt); lt = setTimeout(layout, 120); }
  window.addEventListener("resize", relayout); window.addEventListener("orientationchange", relayout);
  window.addEventListener("scroll", relayout, { passive: true });
  var poll = setInterval(function () { if (!doc.hidden && dragI < 0) layout(); }, 2500);
  setPair(pairIdx);
  host.classList.toggle("col", collapsed); wrap.classList.toggle("hide", collapsed); pill.classList.toggle("hide", !collapsed);
  function mount() {
    (doc.body || doc.documentElement).appendChild(host); layout();
    if (!collapsed) setTimeout(function () { var fi = hasFeiyu(); react(fi >= 0 ? fi : 0, null, true); }, 1200);
    scheduleAuto(false); autoT && clearTimeout(autoT); autoT = setTimeout(function () { scheduleAuto(true); }, 9000);
  }
  if (doc.body) mount(); else doc.addEventListener("DOMContentLoaded", mount);

  window.DafeiyuWidget = {
    open: function () { setCollapsed(false, true); }, close: function () { setCollapsed(true, true); },
    next: function () { bSw.click(); }, react: function (k, i) { react(i == null ? active : i, k); },
    interact: function (n) { lastUser = Date.now(); play(n || nextInteract()); }, dance: function () { lastUser = Date.now(); play("dance", 7200); },
    angle: function (d, i) { i = i == null ? active : i; var a = A[i], ang = a.ch.angles || []; for (var k = 0; k < ang.length; k++) if (ang[k].d === d) setFrame(a, k); },
    setCharacter: function (id) { PAIRS.forEach(function (p, k) { if (p.indexOf(id) >= 0 && PAIRS[pairIdx].indexOf(id) < 0) { setPair(k); layout(); } }); },
    greet: openVid, layout: layout, destroy: function () { clearInterval(poll); clearTimeout(autoT); stopSeq(true); closeVid(); host.remove(); window.__dafeiyuWidgetLoaded = false; }
  };
})();
