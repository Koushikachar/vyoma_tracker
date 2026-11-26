import Image from "next/image";
import mark from "@/public/brand/mark.png";
import markReversed from "@/public/brand/mark-reversed.png";
// Brandbook lockup: sunrise mark + "Vyoma" (indigo, white in dark mode) + "Route" (orange).
// `reversed` = the brandbook's "Dark / reversed" version for indigo panels: white roads and white "Vyoma".
export default function Logo({ size = 32, word = true, reversed = false, className = "" }: { size?: number; word?: boolean; reversed?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image src={reversed ? markReversed : mark} alt={word ? "" : "Vyoma Route"} height={size} style={{ width: "auto", height: size }} priority />
      {word && <span className="font-display font-bold tracking-tight" style={{ fontSize: size * 0.62 }}><span className={reversed ? "text-white" : "text-[#2A1B8D] dark:text-white"}>Vyoma</span><span className="text-[#FF7A00]">Route</span></span>}
    </span>
  );
}
