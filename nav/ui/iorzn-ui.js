/* iorzn-ui.js — iorzn.com 生态共享动效层 v20261213a（无依赖） */
(function(){
  "use strict";
  var doc=document, root=doc.documentElement;
  var me=doc.currentScript||doc.querySelector('script[src*="iorzn-ui.js"]');
  function opt(k,d){var v=me&&me.getAttribute("data-"+k);return v==null?d:v;}
  var SITE=opt("site","fuli"), BAR=opt("bar","1"), REVEAL=opt("reveal",""), GLOW=opt("glow",""), RIPPLE=opt("ripple","button,.btn,a.cta-main,a.cta-ghost");
  var mq=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  var raf=window.requestAnimationFrame||function(f){return setTimeout(f,16);};
  function isDark(){var t=root.getAttribute("data-theme");return t?t==="dark":!!(mq&&mq.matches);}
  function applyScheme(){root.style.colorScheme=isDark()?"dark":"light";}
  try{var st=localStorage.getItem("iz-theme");if(st==="dark"||st==="light")root.setAttribute("data-theme",st);}catch(e){}
  applyScheme();
  function toggleTheme(){
    var next=isDark()?"light":"dark";
    root.classList.add("iz-theming");
    root.setAttribute("data-theme",next);
    try{localStorage.setItem("iz-theme",next);}catch(e){}
    applyScheme();
    setTimeout(function(){root.classList.remove("iz-theming");},400);
  }
  var ICON='<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>';
  function themeBtn(){var b=doc.createElement("button");b.type="button";b.className="iz-theme";b.setAttribute("aria-label","切换深色 / 浅色模式");b.title="切换深色 / 浅色";b.innerHTML=ICON;b.addEventListener("click",toggleTheme);return b;}

  function mountBar(){
    if(BAR==="0"){
      var slot=doc.querySelector(opt("theme-slot",""));
      if(slot&&!slot.querySelector(".iz-theme"))slot.parentNode.insertBefore(themeBtn(),slot);
      return;
    }
    var labels={fuli:"AI福利社",doc:"福利指南",deals:"每日福利",lic:"License Picker"};
    var nav=doc.createElement("nav");nav.className="iz-bar"+(opt("bar-static","0")==="1"?" iz-static":"");nav.setAttribute("aria-label","iorzn 站点导航");
    var links=[["fuli","https://iorzn.com/","福利社"],["deals","https://iorzn.com/deals/","往期福利"],["blog","https://blog.iorzn.com/","博客"],["shop","https://iorzn.com/shop/","商店"],["lic","https://iorzn.com/license-picker/","许可证"]];
    var h='<div class="iz-bar-in"><a class="iz-brand" href="https://iorzn.com/"><span class="iz-mark">i</span><b>iorzn</b><small>'+(labels[SITE]||"")+'</small></a><div class="iz-links">';
    links.forEach(function(l){h+='<a href="'+l[1]+'"'+(l[0]===SITE?' class="on" aria-current="page"':'')+'>'+l[2]+'</a>';});
    nav.innerHTML=h+'</div></div>';
    nav.firstChild.appendChild(themeBtn());
    doc.body.insertBefore(nav,doc.body.firstChild);
  }
  function mountAmbient(){
    var o=doc.createElement("div");o.className="iz-orbs";o.setAttribute("aria-hidden","true");o.innerHTML="<i></i><i></i><i></i>";doc.body.insertBefore(o,doc.body.firstChild);
    var bar=doc.createElement("div");bar.id="iz-progress";bar.className="idle";doc.body.appendChild(bar);
    var t=doc.createElement("button");t.type="button";t.id="iz-top";t.setAttribute("aria-label","回到顶部");
    t.innerHTML='<svg viewBox="0 0 46 46" aria-hidden="true"><defs><linearGradient id="iz-top-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--iz-a)"/><stop offset=".55" stop-color="var(--iz-c)"/><stop offset="1" stop-color="var(--iz-b)"/></linearGradient></defs><circle class="bg" cx="23" cy="23" r="20"/><circle class="fg" cx="23" cy="23" r="20"/></svg><span>↑</span>';
    t.addEventListener("click",function(){window.scrollTo({top:0,behavior:reduce?"auto":"smooth"});});
    doc.body.appendChild(t);
  }
  var tick=false;
  function onScroll(){
    if(tick)return;tick=true;
    raf(function(){
      tick=false;
      var max=Math.max(1,root.scrollHeight-innerHeight),y=pageYOffset||root.scrollTop||0,r=Math.min(1,y/max);
      var b=doc.getElementById("iz-progress");if(b){b.style.transform="scaleX("+r.toFixed(4)+")";b.classList.toggle("idle",y<4);}
      var t=doc.getElementById("iz-top");if(t){t.classList.toggle("show",y>520);var fg=t.querySelector(".fg");if(fg)fg.style.strokeDashoffset=String(126*(1-r));}
    });
  }
  function stars(){
    if(reduce)return;
    var cv=doc.createElement("canvas");cv.id="iz-canvas";cv.setAttribute("aria-hidden","true");doc.body.insertBefore(cv,doc.body.firstChild);
    var ctx=cv.getContext("2d");if(!ctx)return;
    var W=0,H=0,dpr=Math.min(devicePixelRatio||1,2),P=[],run=true,mx=-999,my=-999,col="16,185,129";
    function readCol(){var v=getComputedStyle(root).getPropertyValue("--iz-pa").trim();if(v)col=v;}
    function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
    function seed(){var n=Math.round(Math.min(60,Math.max(20,W*H/30000)));P=[];for(var i=0;i<n;i++)P.push({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.5+.4,vx:(Math.random()-.5)*.1,vy:-(Math.random()*.2+.03),tw:Math.random()*6.28,ts:Math.random()*.02+.006});}
    readCol();size();seed();
    var rt;addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(function(){size();seed();},200);});
    addEventListener("pointermove",function(e){mx=e.clientX;my=e.clientY;},{passive:true});
    doc.addEventListener("visibilitychange",function(){run=!doc.hidden;if(run)loop();});
    var frame=0;
    function loop(){
      if(!run)return;
      if((frame++&63)===0)readCol();
      var dark=isDark();ctx.clearRect(0,0,W,H);
      for(var i=0;i<P.length;i++){
        var p=P[i];p.x+=p.vx;p.y+=p.vy;p.tw+=p.ts;
        var dx=p.x-mx,dy=p.y-my,d2=dx*dx+dy*dy;if(d2<12100){var f=(1-d2/12100)*.012;p.x+=dx*f;p.y+=dy*f;}
        if(p.y<-6){p.y=H+6;p.x=Math.random()*W;} if(p.x<-6)p.x=W+6;else if(p.x>W+6)p.x=-6;
        var a=(.3+.32*Math.sin(p.tw))*(dark?.85:.55);
        ctx.beginPath();ctx.fillStyle=dark?"rgba(210,225,255,"+a+")":"rgba("+col+","+a+")";ctx.arc(p.x,p.y,p.r,0,6.2832);ctx.fill();
        if(p.r>1.4){ctx.beginPath();ctx.fillStyle="rgba("+col+","+(a*.16)+")";ctx.arc(p.x,p.y,p.r*3.6,0,6.2832);ctx.fill();}
      }
      raf(loop);
    }
    loop();
  }
  function sparkle(x,y){
    if(reduce||!doc.body.animate)return;
    var g=["✦","✧","·","✨"],c=["var(--iz-a)","var(--iz-b)","var(--iz-c)"];
    for(var i=0;i<6;i++){
      var s=doc.createElement("span");s.className="iz-spark";s.textContent=g[i%g.length];s.style.left=x+"px";s.style.top=y+"px";s.style.color=c[i%3];doc.body.appendChild(s);
      var ang=Math.random()*6.28,dist=22+Math.random()*30;
      var an=s.animate([{transform:"translate(-50%,-50%) scale(.6)",opacity:1},{transform:"translate("+(Math.cos(ang)*dist-8)+"px,"+(Math.sin(ang)*dist-8)+"px) scale(1)",opacity:0}],{duration:620+Math.random()*260,easing:"cubic-bezier(.2,.7,.2,1)"});
      an.onfinish=(function(n){return function(){n.remove();};})(s);
    }
  }
  function ripple(e){
    if(reduce||!RIPPLE)return;
    var el=e.target&&e.target.closest&&e.target.closest(RIPPLE);
    if(!el||el.disabled||el.closest(".iz-bar")||el.id==="iz-top")return;
    var cs=getComputedStyle(el);
    if(cs.display==="none"||cs.display==="inline")return;
    if(!el.classList.contains("iz-rp")&&!el.classList.contains("iz-rp-o"))el.classList.add(cs.position==="static"?"iz-rp":"iz-rp-o");
    var r=el.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=doc.createElement("span");
    s.className="iz-ripple";s.style.width=s.style.height=d+"px";s.style.left=(e.clientX-r.left-d/2)+"px";s.style.top=(e.clientY-r.top-d/2)+"px";
    el.appendChild(s);setTimeout(function(){s.remove();},700);
    if(el.matches("a.cta-main,.buy,.submit,.btn-go,.copy-btn,.invite-copy,.search-go"))sparkle(e.clientX,e.clientY);
  }
  var io=null;
  function reveal(scope){
    if(!REVEAL||reduce||!("IntersectionObserver" in window))return;
    if(!io)io=new IntersectionObserver(function(es){es.forEach(function(en){if(!en.isIntersecting)return;var el=en.target;io.unobserve(el);el.classList.add("in");setTimeout(function(){el.classList.remove("iz-rv","in");el.style.removeProperty("--d");},1100);});},{rootMargin:"0px 0px -6% 0px",threshold:.04});
    var list=(scope||doc).querySelectorAll(REVEAL),n=0;
    for(var i=0;i<list.length;i++){
      var el=list[i];if(el.__iz)continue;el.__iz=1;
      var rc=el.getBoundingClientRect();
      if(rc.bottom<0)continue;
      el.classList.add("iz-rv");el.style.setProperty("--d",(rc.top<innerHeight?Math.min(n++,8)*55:0)+"ms");io.observe(el);
    }
  }
  function glow(){
    if(!GLOW)return;
    doc.addEventListener("pointermove",function(e){
      var el=e.target&&e.target.closest&&e.target.closest(GLOW);if(!el)return;
      if(!el.classList.contains("iz-glow")){el.classList.add("iz-glow");if(getComputedStyle(el).position==="static")el.style.position="relative";}
      var r=el.getBoundingClientRect();el.style.setProperty("--mx",(e.clientX-r.left)+"px");el.style.setProperty("--my",(e.clientY-r.top)+"px");
    },{passive:true});
  }
  function init(){
    root.classList.add("iz-on","iz-site-"+SITE);
    mountBar();mountAmbient();stars();glow();reveal();
    addEventListener("scroll",onScroll,{passive:true});addEventListener("resize",onScroll);onScroll();
    doc.addEventListener("pointerdown",ripple,{passive:true});
    if(REVEAL&&"MutationObserver" in window){var mt;new MutationObserver(function(){clearTimeout(mt);mt=setTimeout(function(){reveal();},60);}).observe(doc.body,{childList:true,subtree:true});}
    if(mq&&mq.addEventListener)mq.addEventListener("change",applyScheme);
  }
  if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",init);else init();
  window.izToggleTheme=toggleTheme;
})();
