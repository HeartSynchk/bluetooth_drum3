
/* HeartSync Brand Experience 2.0 | No analytics, network APIs or game changes. */
(() => {
  "use strict";
  if (window.__hsBrandExperienceLoaded) return;
  window.__hsBrandExperienceLoaded = true;

  const scriptURL = document.currentScript?.src || document.baseURI;
  const asset = name => new URL(name, scriptURL).href;
  const init = () => {
    const header = document.querySelector("body > header");
    const oldLogo = header?.querySelector(":scope > img");
    const home = document.querySelector("#home.hs-brand-ad");
    const about = document.querySelector("#about.hs-about-ad");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const large = window.matchMedia("(min-width:951px) and (min-height:800px)");
    // Keep the previous logo if a new asset fails to load.
    if (oldLogo && header) {
      const preload = new Image();
      preload.onload = () => {
        oldLogo.src = preload.src;
        oldLogo.alt = "HeartSync";
        oldLogo.classList.add("hs-brand-nav-logo");
        oldLogo.setAttribute("role", "link");
        oldLogo.setAttribute("aria-label", "HeartSync — Home");
        oldLogo.tabIndex = 0;
        const goHome = () => {
          if (typeof window.heartSyncNavigate === "function") window.heartSyncNavigate("home");
          else if (location.hash !== "#home") location.hash = "home";
          else window.scrollTo(0,0);
        };
        oldLogo.addEventListener("click",goHome);
        oldLogo.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {e.preventDefault();goHome();}
        });
        header.classList.add("hs-brand-ready");
      };
      preload.src = asset("heartsync-nav.png");
    }

    const addLogo = (target, name, cls) => {
      if (!target || target.querySelector("." + cls)) return;
      const image = new Image();
      image.alt = ""; image.decoding = "async";
      image.className = cls;
      image.onload = () => target.prepend(image);
      image.src = asset(name);
    };
    addLogo(home?.querySelector(".hsad-product-placeholder"),"heartsync-logo.png","hs-brand-hero-logo");
    addLogo(home?.querySelector(".hsad-end"),"heartsync-logo.png","hs-brand-end-logo");
    addLogo(about?.querySelector(".hsa-hero"),"heartsync-symbol.png","hs-brand-about-symbol");

    const icon = document.createElement("link");
    icon.rel = "icon"; icon.href = asset("heartsync-favicon.ico");
    icon.type = "image/x-icon"; document.head.append(icon);

    const hero = home?.querySelector(".hsad-hero");
    let shell, cue;
    if (hero && !hero.parentElement.classList.contains("hs-brand-scroll-shell")) {
      shell = document.createElement("div");
      shell.className = "hs-brand-scroll-shell";
      hero.before(shell); shell.append(hero);
      cue = document.createElement("div");
      cue.className = "hs-brand-scroll-cue";
      cue.setAttribute("aria-hidden","true");
      cue.innerHTML = '<span class="hsad-en">SCROLL TO DISCOVER</span><span class="hsad-zh">向下探索</span><i></i>';
      hero.append(cue);
    }

    let frame = 0;
    const clamp = x => Math.max(0,Math.min(1,x));
    function render() {
      frame = 0;
      if (!shell) return;
      const active = !reduce.matches && !home.hidden && large.matches;
      shell.classList.toggle("hs-brand-motion",active);
      const rect = shell.getBoundingClientRect();
      const travel = Math.max(1,rect.height-hero.getBoundingClientRect().height);
      const p = active ? clamp(-rect.top/travel) : 0;
      const smooth = p*p*(3-2*p);
      shell.style.setProperty("--hs-progress",p.toFixed(4));
      shell.style.setProperty("--hs-zoom",(1+.075*smooth).toFixed(4));
      shell.style.setProperty("--hs-orbit-scale",(1+.18*smooth).toFixed(4));
      shell.style.setProperty("--hs-orbit-y",(-18*smooth).toFixed(2)+"px");
      shell.style.setProperty("--hs-copy-y",(-10*smooth).toFixed(2)+"px");
    }
    function schedule() {if (!frame) frame=requestAnimationFrame(render);}
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule,{passive:true});
    window.addEventListener("hashchange",schedule);
    if (reduce.addEventListener) reduce.addEventListener("change",schedule);
    if (large.addEventListener) large.addEventListener("change",schedule);
    if (home && "MutationObserver" in window) {
      new MutationObserver(schedule).observe(home,{attributes:true,attributeFilter:["hidden"]});
    }
    schedule();

    // Content is never hidden while waiting for JavaScript.
    // Reveal only when entering view, and animate at most once per element.
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (!reduce.matches) entry.target.classList.add("hs-brand-revealed");
          observer.unobserve(entry.target);
        }
      },{threshold:.16});
      document.querySelectorAll(
        "#home .hsad-impact-inner > div, #home .hsad-techgrid > article, "+
        "#home .hsad-learn > *, #home .hsad-star-content > *, #home .hsad-end > h2, "+
        "#about .hsa-section > h2, #about .hsa-section > p, #about .hsa-story > *, "+
        "#about .hsa-vision-wrap > *, #about .hsa-star-story > *"
      ).forEach(el => observer.observe(el));
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
