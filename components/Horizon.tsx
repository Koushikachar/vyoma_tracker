// Brandbook "Route / Horizon shape": rising sun over a sweeping horizon with a road leading to it. Decorative only.
// Extra-wide canvas (2400) + "slice": wide screens show more horizon, narrow ones crop the sides, the sun stays whole.
// Class names (horizon / hz-*) are hooks for the sunrise animation in components/MotionFX.tsx.
export default function Horizon({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const id = `hz-${tone}`;
  return (
    <svg viewBox="0 0 2400 360" preserveAspectRatio="xMidYMax slice" className={`horizon ${className}`} aria-hidden>
      <defs>
        <radialGradient id={`${id}-sun`} cx="50%" cy="100%" r="100%"><stop offset="0" stopColor="#FFE27A" /><stop offset=".35" stopColor="#FFC107" /><stop offset="1" stopColor="#FF7A00" /></radialGradient>
        <linearGradient id={`${id}-road`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor={tone === "dark" ? "#fff" : "#F5F7FF"} /></linearGradient>
      </defs>
      <path className="hz-sun" d="M1090 238 A110 110 0 0 1 1310 238 Z" fill={`url(#${id}-sun)`} />
      <path className="hz-band" d="M-200 360 V240 C700 262 1000 238 1200 236 C1400 238 1700 262 2600 240 V360 Z" fill="#FF7A00" opacity=".9" />
      <path className="hz-band" d="M-200 360 V280 C800 290 1050 250 1200 240 C1350 250 1600 290 2600 280 V360 Z" fill="#FFC107" opacity=".55" />
      <path className="hz-band" d="M-200 360 V300 C800 300 1080 262 1200 242 C1320 262 1600 300 2600 300 V360 Z" fill={tone === "dark" ? "#4B35C4" : "#2A1B8D"} />
      <path className="hz-road" d="M1192 242 H1208 L1360 360 H1040 Z" fill={`url(#${id}-road)`} />
    </svg>
  );
}
