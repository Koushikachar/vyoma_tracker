"use client";
import { useEffect } from "react";
// Site-wide GSAP layer, driven by attributes so pages stay server components:
//   data-reveal      element fades/rises in when scrolled into view
//   data-stagger     its children do, one after another
//   data-parallax=N  drifts N% while its parent scrolls past
//   svg.horizon      brand horizon plays a sunrise (bands slide in, road draws, sun rises)
//   data-stack       its panels are sticky (CSS, desktop); each shrinks back as the next one slides over it
//   data-draw        a line that grows as its parent scrolls past; data-rider travels along the same line
//   data-grow        widens to full size as it scrolls in
//   data-cascade     wrapper whose CURRENT page root's sections stagger in (admin: the layout stays, the page inside changes)
// <html class="motion"> (set in layout only when motion is allowed) hides not-yet-revealed elements via CSS.
// A MutationObserver picks up content whenever it appears (streamed pages, loading.tsx swaps, client navigation).
// Server-rendered markup is only touched after window "load" + an idle moment, i.e. after React finished hydrating it
// (React tags nodes with __reactFiber before it is done checking them, so that tag alone is not a safe signal).
const SEL = "[data-reveal],[data-stagger],[data-parallax],svg.horizon,[data-cascade]>*,[data-stack],[data-draw],[data-grow]";
const isHydrated = (n: Element) => Object.keys(n).some(k => k.startsWith("__reactFiber"));
const afterHydration = () => new Promise<void>(res => {
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(() => res(), { timeout: 600 }) : setTimeout(res, 200));
  if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
});
export default function MotionFX() {
  useEffect(() => {
    const root = document.documentElement; if (!root.classList.contains("motion")) return;
    let dead = false, obs: MutationObserver | undefined, retry = 0;
    const giveUp = setTimeout(() => root.classList.remove("motion"), 4000); // GSAP/page never got ready: show everything, unanimated
    Promise.all([import("gsap"), import("gsap/ScrollTrigger"), afterHydration()]).then(([{ gsap }, { ScrollTrigger }]) => {
      clearTimeout(giveUp); if (dead || !root.classList.contains("motion")) return; gsap.registerPlugin(ScrollTrigger);
      const done = new WeakSet<Element>(); let firstScan = true;
      const show = (els: Element[], stagger = 0.08) => { els.forEach(e => e.classList.add("in")); gsap.fromTo(els, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", stagger, overwrite: true, onInterrupt: () => gsap.set(els, { y: 0, opacity: 1 }) }); }; // a killed tween must never leave content hidden
      const setup = (el: Element) => {
        if (el.matches("[data-reveal]")) ScrollTrigger.create({ trigger: el, start: "top 92%", end: "max", once: true, onEnter: () => show([el]) });
        if (el.matches("[data-stagger]")) ScrollTrigger.create({ trigger: el, start: "top 92%", end: "max", once: true, onEnter: () => show(Array.from(el.children).filter(x => !x.classList.contains("in")), 0.1) });
        if (el.matches("[data-parallax]")) gsap.to(el, { yPercent: Number((el as HTMLElement).dataset.parallax) || 12, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top top", end: "bottom top", scrub: true } });
        if (el.matches("[data-stack]") && matchMedia("(min-width: 1024px)").matches) Array.from(el.children).slice(0, -1).forEach((p, i) => gsap.fromTo(p.querySelector("[data-stack-in]"), { scale: 1, filter: "brightness(1)" }, { scale: 0.93, filter: "brightness(.88)", transformOrigin: "50% 0%", ease: "none", scrollTrigger: { trigger: el.children[i + 1], start: "top bottom", end: "top 96px", scrub: true } }));
        if (el.matches("[data-draw]")) { const t = { trigger: el.parentElement, start: "top 60%", end: "bottom 60%", scrub: 0.4 }; gsap.fromTo(el, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: t }); gsap.fromTo(el.parentElement!.querySelector("[data-rider]"), { top: "0%", yPercent: 0 }, { top: "100%", yPercent: -100, ease: "none", scrollTrigger: { ...t } }); }
        if (el.matches("[data-grow]")) gsap.fromTo(el, { scale: 0.86 }, { scale: 1, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 25%", scrub: true } });
        // Admin page root: its sections slide in on page switches. Not on the first load: that content was already shown
        // instantly (no CSS pre-hide for admin), and animating it again would flash. New pages are caught by the observer
        // before their first paint, so fromTo starts them hidden.
        if (el.parentElement?.matches("[data-cascade]") && !firstScan) show(Array.from(el.children), 0.06);
        if (el.matches("svg.horizon")) gsap.timeline({ scrollTrigger: { trigger: el, start: "top 96%", end: "max", once: true } })
          .from(el.querySelectorAll(".hz-band"), { xPercent: i => (i % 2 ? 6 : -6), opacity: 0, duration: 1.1, ease: "power2.out", stagger: 0.12 })
          .from(el.querySelector(".hz-road"), { scaleY: 0, transformOrigin: "50% 0%", duration: 0.9, ease: "power3.out" }, "-=0.7")
          .from(el.querySelector(".hz-sun"), { y: 120, duration: 1.5, ease: "power3.out" }, "-=1");
      };
      const scan = () => {
        if (dead) return; clearTimeout(retry);
        ScrollTrigger.getAll().forEach(t => { if (t.trigger && !t.trigger.isConnected) t.kill(); }); // old page left the DOM
        let pending = false, added = false;
        document.querySelectorAll(SEL).forEach(el => { if (done.has(el)) return; if (!isHydrated(el)) { pending = true; return; } done.add(el); setup(el); added = true; });
        firstScan = false; if (added) ScrollTrigger.refresh();
        if (pending) retry = window.setTimeout(scan, 60); // hydration does not mutate the DOM, so poll until it finishes
      };
      let queued = false; obs = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; scan(); }); } });
      obs.observe(document.body, { childList: true, subtree: true }); scan();
    }).catch(() => root.classList.remove("motion"));
    return () => { dead = true; clearTimeout(giveUp); clearTimeout(retry); obs?.disconnect(); };
  }, []);
  return null;
}
