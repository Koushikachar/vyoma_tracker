"use client";
import { useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
type Mod = { Player: typeof import("@remotion/player").Player; Scene: typeof import("./FilmScene").default; film: typeof import("./FilmScene").FILM };
// Remotion loads only when the film is about to scroll into view. It plays while visible, and waits for a press if the visitor prefers reduced motion.
export default function Film() {
  const box = useRef<HTMLDivElement>(null), player = useRef<PlayerRef>(null); const [m, setM] = useState<Mod | null>(null); const [tall, setTall] = useState(false);
  useEffect(() => { setTall(matchMedia("(max-width: 639px)").matches); const el = box.current!;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); Promise.all([import("@remotion/player"), import("./FilmScene")]).then(([p, s]) => setM({ Player: p.Player, Scene: s.default, film: s.FILM })).catch(() => {}); }, { rootMargin: "400px" }); io.observe(el); return () => io.disconnect(); }, []);
  useEffect(() => { if (!m || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) player.current?.play(); else player.current?.pause(); }, { threshold: 0.35 }); io.observe(box.current!); return () => io.disconnect(); }, [m]);
  return <div ref={box} role="group" aria-label="Short film: an order comes in, you compare courier prices, book it, print the label, and the customer follows the parcel until it is delivered" className="aspect-[4/5] w-full overflow-hidden rounded-[2rem] bg-sun sm:aspect-video">
    {m && <m.Player ref={player} component={m.Scene} durationInFrames={m.film.frames} fps={m.film.fps} compositionWidth={tall ? 720 : 1280} compositionHeight={tall ? 900 : 720} style={{ width: "100%", height: "100%" }} controls loop numberOfSharedAudioTags={0} initiallyMuted showVolumeControls={false} allowFullscreen={false} initialFrame={60} acknowledgeRemotionLicense />}</div>;
}
