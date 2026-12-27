import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, useState, type RefObject } from "react";

gsap.registerPlugin(ScrollTrigger);

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useSmoothScroll(active: boolean) {
  useEffect(() => {
    if (!active || reducedMotion()) return;
    const lenis = new Lenis({ lerp: 0.12 });
    const tick = (time: number) => lenis.raf(time * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [active]);
}

export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress: (progress: number) => void, start = "top bottom", end = "bottom top") {
  const latest = useRef(onProgress);
  latest.current = onProgress;
  useEffect(() => {
    if (!ref.current) return;
    const trigger = ScrollTrigger.create({
      trigger: ref.current, start, end,
      onUpdate: (self) => latest.current(self.progress),
      onRefresh: (self) => latest.current(self.progress),
    });
    return () => trigger.kill();
  }, [ref, start, end]);
}

export function useSeen(ref: RefObject<HTMLElement | null>, margin = "-12%") {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setSeen(true);
        observer.disconnect();
      }
    }, { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, margin]);
  return seen;
}
