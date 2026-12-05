
/* HeartSync / The Art of Beginning — independent brand opening */
(() => {
  "use strict";
  const track = document.getElementById("hsb-opening");
  const home = document.getElementById("home");
  if (!track || !home || track.dataset.hsbMounted) return;
  const doc = document.documentElement;
  // Avoid replacing the usable fallback if the stylesheet did not load.
  if (getComputedStyle(track).getPropertyValue("--ink").trim() !== "#292648") return;
  track.dataset.hsbMounted = "true";
  track.innerHTML = "<div class=\"hsb-stage\" id=\"hsb-stage\">\n<div aria-hidden=\"true\" class=\"hsb-field\"></div>\n<div aria-hidden=\"true\" class=\"hsb-beat-field\"></div>\n<div class=\"hsb-scene hsb-begin\" id=\"hsb-intro\">\n<div aria-label=\"HeartSync original emblem\" class=\"hsb-art\" id=\"hsb-art\">\n<div class=\"hsb-camera\" id=\"hsb-camera\">\n<div class=\"hsb-assembly\">\n<img alt=\"HeartSync\" class=\"hsb-mark\" fetchpriority=\"high\" src=\"assets/HeartSync_Brand_Experience_2/heartsync-symbol.png\"/>\n<img alt=\"\" aria-hidden=\"true\" class=\"hsb-note\" src=\"assets/HeartSync_Art_of_Beginning/heartsync-note.png\"/>\n<svg aria-hidden=\"true\" class=\"hsb-signature\" viewbox=\"0 0 821 855\">\n<defs>\n<lineargradient id=\"hsb-edgeLight\" x1=\"0\" x2=\"1\" y1=\".15\" y2=\".85\">\n<stop stop-color=\"#fff4dc\"></stop><stop offset=\".4\" stop-color=\"#f6b8c5\"></stop><stop offset=\".72\" stop-color=\"#b8a2e3\"></stop><stop offset=\"1\" stop-color=\"#d0f1e8\"></stop>\n</lineargradient>\n</defs>\n<g stroke=\"url(#hsb-edgeLight)\">\n<path class=\"hsb-trace hsb-trace-left hsb-trace-halo\" d=\"M424.00,834.00 Q372.00,800.00 305.00,763.00 Q238.00,726.00 205.00,704.00 Q172.00,682.00 158.50,671.00 Q145.00,660.00 127.00,642.00 Q109.00,624.00 97.00,609.00 Q85.00,594.00 73.50,576.00 Q62.00,558.00 50.50,534.00 Q39.00,510.00 31.00,483.00 Q23.00,456.00 21.00,441.00 Q19.00,426.00 19.50,404.00 Q20.00,382.00 25.50,360.00 Q31.00,338.00 38.50,323.00 Q46.00,308.00 56.50,294.00 Q67.00,280.00 74.50,273.00 Q82.00,266.00 92.50,259.00 Q103.00,252.00 110.50,249.00 Q118.00,246.00 113.00,238.00 L108.00,230.00\" pathlength=\"100\"></path>\n<path class=\"hsb-trace hsb-trace-left\" d=\"M424.00,834.00 Q372.00,800.00 305.00,763.00 Q238.00,726.00 205.00,704.00 Q172.00,682.00 158.50,671.00 Q145.00,660.00 127.00,642.00 Q109.00,624.00 97.00,609.00 Q85.00,594.00 73.50,576.00 Q62.00,558.00 50.50,534.00 Q39.00,510.00 31.00,483.00 Q23.00,456.00 21.00,441.00 Q19.00,426.00 19.50,404.00 Q20.00,382.00 25.50,360.00 Q31.00,338.00 38.50,323.00 Q46.00,308.00 56.50,294.00 Q67.00,280.00 74.50,273.00 Q82.00,266.00 92.50,259.00 Q103.00,252.00 110.50,249.00 Q118.00,246.00 113.00,238.00 L108.00,230.00\" pathlength=\"100\"></path>\n<path class=\"hsb-trace hsb-trace-top hsb-trace-halo\" d=\"M623.00,192.00 Q649.00,198.00 659.50,202.00 Q670.00,206.00 679.50,211.00 Q689.00,216.00 705.50,228.00 Q722.00,240.00 736.00,255.00 Q750.00,270.00 757.50,281.00 Q765.00,292.00 771.00,303.00 Q777.00,314.00 784.50,334.00 Q792.00,354.00 796.50,380.00 Q801.00,406.00 801.00,425.00 Q801.00,444.00 798.00,465.00 Q795.00,486.00 792.00,497.00 Q789.00,508.00 783.00,524.00 Q777.00,540.00 768.50,556.00 Q760.00,572.00 750.00,586.00 L740.00,600.00\" pathlength=\"100\"></path>\n<path class=\"hsb-trace hsb-trace-top\" d=\"M623.00,192.00 Q649.00,198.00 659.50,202.00 Q670.00,206.00 679.50,211.00 Q689.00,216.00 705.50,228.00 Q722.00,240.00 736.00,255.00 Q750.00,270.00 757.50,281.00 Q765.00,292.00 771.00,303.00 Q777.00,314.00 784.50,334.00 Q792.00,354.00 796.50,380.00 Q801.00,406.00 801.00,425.00 Q801.00,444.00 798.00,465.00 Q795.00,486.00 792.00,497.00 Q789.00,508.00 783.00,524.00 Q777.00,540.00 768.50,556.00 Q760.00,572.00 750.00,586.00 L740.00,600.00\" pathlength=\"100\"></path>\n<path class=\"hsb-trace hsb-trace-bottom hsb-trace-halo\" d=\"M711.00,480.00 Q721.00,490.00 726.50,502.00 Q732.00,514.00 734.00,525.00 Q736.00,536.00 736.00,550.00 Q736.00,564.00 734.50,574.00 Q733.00,584.00 729.00,598.00 Q725.00,612.00 718.50,625.00 Q712.00,638.00 704.00,649.00 Q696.00,660.00 681.00,675.00 Q666.00,690.00 647.50,704.00 Q629.00,718.00 605.50,732.00 Q582.00,746.00 519.50,779.00 L457.00,812.00\" pathlength=\"100\"></path>\n<path class=\"hsb-trace hsb-trace-bottom\" d=\"M711.00,480.00 Q721.00,490.00 726.50,502.00 Q732.00,514.00 734.00,525.00 Q736.00,536.00 736.00,550.00 Q736.00,564.00 734.50,574.00 Q733.00,584.00 729.00,598.00 Q725.00,612.00 718.50,625.00 Q712.00,638.00 704.00,649.00 Q696.00,660.00 681.00,675.00 Q666.00,690.00 647.50,704.00 Q629.00,718.00 605.50,732.00 Q582.00,746.00 519.50,779.00 L457.00,812.00\" pathlength=\"100\"></path>\n</g>\n</svg>\n</div>\n</div>\n</div>\n<div class=\"hsb-copy\">\n<h2 class=\"hsb-title\"><span class=\"hsad-en\">Music Lights<span class=\"hsb-accent\">Brighter Tomorrows.</span></span><span class=\"hsad-zh\">用音樂<span class=\"hsb-accent\">點亮更美好的明天。</span></span></h2>\n<div class=\"hsb-action-row\">\n<button class=\"hsb-cta\" data-hsb-next=\"\" type=\"button\"><span class=\"hsad-en\">Discover HeartSync</span><span class=\"hsad-zh\">探索 HeartSync</span><svg fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M4 12h15m-6-6 6 6-6 6\"></path></svg></button>\n</div>\n</div>\n<button class=\"hsb-scroll-cue\" data-hsb-next=\"\" type=\"button\"><span class=\"hsad-en\">Scroll to discover</span><span class=\"hsad-zh\">向下探索</span><svg fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" viewbox=\"0 0 24 24\"><path d=\"M12 5v14m-5-5 5 5 5-5\"></path></svg></button>\n</div>\n<div class=\"hsb-scene hsb-beat\" id=\"hsb-first-beat\" tabindex=\"-1\">\n<div aria-hidden=\"true\" class=\"hsb-beat-visual\">\n<svg fill=\"none\" viewbox=\"0 0 760 180\">\n<defs>\n<lineargradient id=\"hsb-pulseColor\"><stop stop-color=\"#e9b0bc\" stop-opacity=\".08\"></stop><stop offset=\".29\" stop-color=\"#dc8ba4\"></stop><stop offset=\".49\" stop-color=\"#ae93dc\"></stop><stop offset=\".67\" stop-color=\"#84b6d6\"></stop><stop offset=\"1\" stop-color=\"#97c8bd\" stop-opacity=\".08\"></stop></lineargradient>\n</defs>\n<path d=\"M0 91H230Q243 91 251 76L267 104Q272 111 277 99L302 45Q306 35 310 49L335 141Q339 154 343 141L372 21Q376 7 380 21L405 130Q409 143 413 131L436 67Q441 52 446 66L456 91H760\" opacity=\".075\" stroke=\"#b29bd8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"13\"></path>\n<path class=\"hsb-pulse-line\" d=\"M0 91H230Q243 91 251 76L267 104Q272 111 277 99L302 45Q306 35 310 49L335 141Q339 154 343 141L372 21Q376 7 380 21L405 130Q409 143 413 131L436 67Q441 52 446 66L456 91H760\" pathlength=\"100\" stroke=\"url(#hsb-pulseColor)\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2.6\"></path>\n</svg>\n</div>\n<h2><span class=\"hsad-en\">It all begins<span class=\"hsb-accent\">with a beat.</span></span><span class=\"hsad-zh\">一切，始於<span class=\"hsb-accent\">一次心跳。</span></span></h2>\n<p><span class=\"hsad-en\">Every child has their own rhythm.</span><span class=\"hsad-zh\">每個孩子，都有自己的節奏。</span></p>\n<div class=\"hsb-beat-actions\">\n<button class=\"hsb-cta\" data-hsb-mission=\"\" type=\"button\">\n<span class=\"hsad-en\">Our mission</span><span class=\"hsad-zh\">我們的使命</span><span aria-hidden=\"true\">↓</span>\n</button>\n<a class=\"hsb-play-link\" href=\"#play\"><span class=\"hsad-en\">Explore Play</span><span class=\"hsad-zh\">開始學習</span><span aria-hidden=\"true\"> ↗</span></a>\n</div></div>\n<div aria-hidden=\"true\" class=\"hsb-scene-index\"><span id=\"hsb-scene-label\">01 / 02</span><span class=\"hsb-bar\"></span></div>\n<div class=\"hsb-controls\">\n<button aria-label=\"Replay opening\" class=\"hsb-replay\" data-hsb-replay=\"\" type=\"button\">\n<svg aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.6\" viewbox=\"0 0 24 24\"><path d=\"M3 12a9 9 0 1 1 3 6.7M3 5v7h7\"></path></svg>\n<span class=\"hsad-en\">Replay</span><span class=\"hsad-zh\">重播</span>\n</button>\n<button aria-pressed=\"false\" class=\"hsb-motion\" data-hsb-motion=\"\" type=\"button\">\n<span class=\"hsad-en\">Reduce motion</span><span class=\"hsad-zh\">減少動態效果</span>\n</button>\n</div></div>";
  const stage = track.querySelector("#hsb-stage");
  const intro = track.querySelector("#hsb-intro");
  const beat = track.querySelector("#hsb-first-beat");
  const art = track.querySelector("#hsb-art");
  const replay = track.querySelector("[data-hsb-replay]");
  const motion = track.querySelector("[data-hsb-motion]");
  const header = document.querySelector("body > header");
  const language = document.getElementById("language-select");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const short = matchMedia("(max-height:560px)");
  let manual = false, raf = 0, opening = false, timer = 0, openingY = 0;
  let autoPlayed = false, currentMode = null;
  const clamp = v => Math.max(0,Math.min(1,v));
  const smooth = v => {const t=clamp(v);return t*t*(3-2*t);};
  const set = (k,v) => stage.style.setProperty(k,v);
  const visible = () => !home.hidden && getComputedStyle(home).display !== "none";
  function navHeight() {
    if (!header) return 0;
    const pos = getComputedStyle(header).position;
    return pos === "sticky" || pos === "fixed" ? Math.ceil(header.getBoundingClientRect().height) : 0;
  }
  function staticMode() {
    return reduced.matches || manual || short.matches || innerHeight-navHeight()<520;
  }
  function stopOpening() {
    opening=false;
    clearTimeout(timer);
    intro.classList.remove("hsb-opening-play");
  }
  function labels() {
    motion.setAttribute("aria-pressed",String(reduced.matches||manual));
    motion.disabled=reduced.matches;
    replay.disabled=staticMode();
    motion.querySelector(".hsad-en").textContent=reduced.matches?"Reduced motion (system)":manual?"Enable motion":"Reduce motion";
    motion.querySelector(".hsad-zh").textContent=reduced.matches?"減少動態（系統）":manual?"啟用動態效果":"減少動態效果";
    const chinese=language?.value==="zh";
    replay.setAttribute("aria-label",chinese?"重播開場":"Replay opening");
  }
  function render() {
    raf=0;
    const offset=navHeight();
    track.style.setProperty("--hsb-nav",offset+"px");
    const fixed = !staticMode() && visible();
    if (currentMode !== fixed) {
      currentMode=fixed;
      track.classList.toggle("hsb-static",!fixed);
      // Compatibility with the existing Chapter Motion (step 4).
      track.classList.toggle("hs3-is-moving",fixed);
      labels();
    }
    if (!visible()) {
      stopOpening();
      return;
    }
    if (!fixed) {
      stopOpening();
      intro.inert=beat.inert=false;
      intro.removeAttribute("aria-hidden");
      beat.removeAttribute("aria-hidden");
      intro.style.pointerEvents=beat.style.pointerEvents="auto";
      return;
    }
    const travel=Math.max(1,track.getBoundingClientRect().height-stage.getBoundingClientRect().height);
    const p=clamp((offset-track.getBoundingClientRect().top)/travel);
    if(opening&&Math.abs(scrollY-openingY)>8)stopOpening();
    const z=smooth((p-.08)/.59);
    const reveal=smooth((p-.43)/.33);
    const out=1-smooth((p-.37)/.32);
    const ar=art.getBoundingClientRect(),sr=stage.getBoundingClientRect();
    set("--p",p.toFixed(5));
    set("--camera-scale",(1+7.5*z).toFixed(4));
    set("--camera-x",((sr.left+sr.width/2-(ar.left+ar.width*.35))*z).toFixed(2)+"px");
    set("--camera-y",((sr.top+sr.height/2-(ar.top+ar.height*.53))*z).toFixed(2)+"px");
    set("--copy-y",(-24*smooth(p/.35)).toFixed(2)+"px");
    set("--copy-opacity",(1-smooth((p-.025)/.18)).toFixed(4));
    set("--hero-opacity",out.toFixed(4));
    set("--next-opacity",reveal.toFixed(4));
    set("--next-y",(30*(1-reveal)).toFixed(2)+"px");
    set("--pulse-progress",smooth((p-.45)/.45).toFixed(4));
    intro.inert=p>.20;
    beat.inert=p<.65;
    intro.setAttribute("aria-hidden",String(p>.20));
    beat.setAttribute("aria-hidden",String(p<.65));
    intro.style.pointerEvents=p>.20?"none":"auto";
    beat.style.pointerEvents=p>.65?"auto":"none";
    track.querySelector("#hsb-scene-label").textContent=p<.56?"01 / 02":"02 / 02";
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(render);}
  function startOpening() {
    if (!visible() || staticMode() || scrollY>12) return;
    const logo=track.querySelector(".hsb-mark");
    const note=track.querySelector(".hsb-note");
    if (!logo?.complete || !logo.naturalWidth || !note?.complete || !note.naturalWidth) return;
    stopOpening();
    openingY=scrollY;
    void intro.offsetWidth;
    intro.classList.add("hsb-opening-play");
    opening=true;
    autoPlayed=true;
    timer=setTimeout(stopOpening,2050);
  }
  function maybePlay() {
    render();
    if (!autoPlayed) startOpening();
  }
  function jumpToBeat() {
    stopOpening();
    if (staticMode()) {
      const y=scrollY+beat.getBoundingClientRect().top-navHeight();
      window.scrollTo({top:y,behavior:"instant"});
      beat.focus({preventScroll:true});
    } else {
      const y=scrollY+track.getBoundingClientRect().top-navHeight()+track.offsetHeight-stage.offsetHeight;
      window.scrollTo({top:y,behavior:"smooth"});
    }
  }
  track.querySelectorAll("[data-hsb-next]").forEach(b=>b.addEventListener("click",jumpToBeat));
  track.querySelector("[data-hsb-mission]").addEventListener("click",()=>{
    const mission=document.getElementById("hsad-mission");
    if(mission)mission.scrollIntoView({block:"start",behavior:staticMode()?"instant":"smooth"});
  });
  replay.addEventListener("click",()=>{
    window.scrollTo({top:0,behavior:"instant"});
    render();
    requestAnimationFrame(startOpening);
  });
  motion.addEventListener("click",()=>{
    if(reduced.matches)return;
    manual=!manual;
    stopOpening();
    currentMode=null;
    window.scrollTo({top:0,behavior:"instant"});
    render();labels();
  });
  language?.addEventListener("change",()=>{labels();schedule();});
  for(const q of [reduced,short]){
    const change=()=>{currentMode=null;stopOpening();labels();schedule();};
    if(q.addEventListener)q.addEventListener("change",change);else q.addListener(change);
  }
  addEventListener("scroll",schedule,{passive:true});
  addEventListener("resize",schedule,{passive:true});
  addEventListener("hashchange",()=>{stopOpening();schedule();});
  addEventListener("keydown",e=>{if(e.key==="Escape")stopOpening();});
  intro.addEventListener("focusin",stopOpening);
  if("ResizeObserver" in window && header)new ResizeObserver(schedule).observe(header);
  if("MutationObserver" in window){
    new MutationObserver(()=>{if(!visible())stopOpening();schedule();})
      .observe(home,{attributes:true,attributeFilter:["hidden","style"]});
  }
  // No tracking, audio, storage, new account or network API.
  track.querySelectorAll(".hsb-mark,.hsb-note").forEach(img=>img.addEventListener("load",()=>{if(document.readyState==="complete"&&!autoPlayed)maybePlay();},{once:true}));
  labels();render();
  if(document.readyState==="complete")maybePlay();
  else addEventListener("load",maybePlay,{once:true});
})();
