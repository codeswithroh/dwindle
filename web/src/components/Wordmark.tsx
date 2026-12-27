import { useEffect, useRef } from "react";
import { reducedMotion } from "../lib/motion";

const LETTERS = [..."dwindle"];
const HEAVY = 900;
const LIGHT = 100;

function restingWeight(index: number): number {
  return HEAVY - ((HEAVY - LIGHT) * index) / (LETTERS.length - 1);
}

export function Wordmark({ live = false, className = "" }: { live?: boolean; className?: string }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = root.current;
    if (!live || !node || reducedMotion()) return;
    const letters = [...node.children] as HTMLElement[];
    const current = letters.map((_, index) => restingWeight(index));
    let pointer: number | null = null;
    let frame = 0;
    const step = () => {
      const box = node.getBoundingClientRect();
      let moving = false;
      letters.forEach((letter, index) => {
        const center = (index + 0.5) / letters.length;
        const at = pointer === null ? null : (pointer - box.left) / box.width;
        const target = at === null ? restingWeight(index) : LIGHT + (HEAVY - LIGHT) * Math.exp(-(((center - at) / 0.24) ** 2));
        current[index]! += (target - current[index]!) * 0.14;
        moving ||= Math.abs(target - current[index]!) > 0.5;
        letter.style.fontWeight = String(Math.round(current[index]!));
      });
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { frame ||= requestAnimationFrame(step); };
    const move = (event: PointerEvent) => { pointer = event.clientX; wake(); };
    const leave = () => { pointer = null; wake(); };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
    };
  }, [live]);

  return (
    <span ref={root} className={`wordmark ${className}`} role="img" aria-label="Dwindle">
      {LETTERS.map((letter, index) => (
        <span key={index} aria-hidden style={{ fontWeight: restingWeight(index) }}>{letter}</span>
      ))}
    </span>
  );
}
