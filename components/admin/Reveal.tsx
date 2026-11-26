"use client";
import { motion, animate, useMotionValue, useTransform } from "framer-motion";
import { useEffect } from "react";
// Plain wrapper now: the old framer fade rendered opacity:0 on the server, so the dashboard stayed blank until JS loaded.
// Entrance animation for admin pages comes from components/MotionFX.tsx (data-cascade), which never hides first-load content.
export function Reveal({ children, className = "" }: { children: React.ReactNode; i?: number; className?: string }) {
  return <div className={className}>{children}</div>;
}
export function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const v = useMotionValue(0); const t = useTransform(v, x => Math.round(x) + suffix);
  useEffect(() => { const c = animate(v, to, { duration: 0.9, ease: "easeOut" }); return () => c.stop(); }, [to, v]);
  return <motion.span>{t}</motion.span>;
}
