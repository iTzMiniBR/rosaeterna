import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import AsciiRose from "@/components/AsciiRose";
import PixelVerse from "@/components/PixelVerse";
import { audioEngine } from "@/lib/audio";

const DRIFT = [
  { char: "+", left: "8%", top: "72%", delay: "0s", duration: "22s", size: "text-xl" },
  { char: ".", left: "18%", top: "28%", delay: "3s", duration: "26s", size: "text-lg" },
  { char: "*", left: "79%", top: "64%", delay: "6s", duration: "24s", size: "text-base" },
  { char: ":", left: "88%", top: "34%", delay: "1.5s", duration: "30s", size: "text-2xl" },
  { char: "/", left: "34%", top: "14%", delay: "9s", duration: "28s", size: "text-lg" },
  { char: "=", left: "62%", top: "82%", delay: "4.5s", duration: "25s", size: "text-base" },
  { char: ".", left: "48%", top: "88%", delay: "11s", duration: "32s", size: "text-xl" },
  { char: "-", left: "71%", top: "18%", delay: "7.5s", duration: "27s", size: "text-base" },
  { char: "|", left: "12%", top: "48%", delay: "13s", duration: "31s", size: "text-lg" },
  { char: ">", left: "92%", top: "78%", delay: "5s", duration: "29s", size: "text-base" },
];

const Index = () => {
  const [muted, setMuted] = useState(false);
  const driftRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // the soundtrack starts on load; if the browser blocks autoplay the engine
  // retries on the first gesture
  useEffect(() => {
    void audioEngine.start();
  }, []);

  // the background glyphs lean with the music, like dust caught in the wind
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const music = audioEngine.read();
      const push = music.level * 16 + music.bass * 12;
      for (let i = 0; i < driftRefs.current.length; i++) {
        const el = driftRefs.current[i];
        if (!el) continue;
        const sway = Math.sin(i * 1.7 + music.mid * 2);
        const lift = Math.cos(i * 1.3 + music.air * 2);
        el.style.transform = `translate3d(${(sway * push).toFixed(2)}px, ${(
          -lift *
          push *
          0.8
        ).toFixed(2)}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[var(--ink)]">
      {/* drifting ascii dust, nudged by the soundtrack */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {DRIFT.map((d, i) => (
          <span
            key={i}
            ref={(node) => {
              driftRefs.current[i] = node;
            }}
            className="absolute"
            style={{
              left: d.left,
              top: d.top,
              willChange: "transform",
            }}
          >
            <span
              className={`block animate-drift font-mono ${d.size} select-none text-[var(--blush)]`}
              style={{
                animationDelay: d.delay,
                animationDuration: d.duration,
                opacity: 0.35,
              }}
            >
              {d.char}
            </span>
          </span>
        ))}
      </div>

      {/* the rose */}
      <AsciiRose
        onTap={() => audioEngine.chime()}
        className="rose-bloom absolute inset-0 h-full w-full animate-fade-in"
      />

      {/* soft edge falloff, printed under the type */}
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(126% 104% at 50% 50%, rgba(8, 2, 16, 0) 58%, rgba(6, 1, 12, 0.7) 100%)",
        }}
      />

      {/* pixel verse — bottom left */}
      <footer className="pointer-events-none absolute bottom-16 left-4 z-10 max-w-[20rem] sm:bottom-14 sm:left-8 sm:max-w-[24rem] md:bottom-16 md:left-12 md:max-w-[30rem]">
        <div className="animate-pixel-in" style={{ animationDelay: "420ms" }}>
          <PixelVerse />
        </div>
      </footer>

      {/* sound toggle */}
      <button
        type="button"
        aria-label={muted ? "Ligar som" : "Desligar som"}
        aria-pressed={!muted}
        onClick={() => setMuted(audioEngine.toggleMuted())}
        className="absolute bottom-5 right-4 z-20 grid h-9 w-9 place-items-center border border-[#ff9ec8]/30 bg-[#150a24]/70 text-[#ffc2df] transition-colors hover:border-[#ff9ec8]/60 hover:text-[#ffe6f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9ec8]/50 sm:bottom-8 sm:right-8"
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
    </main>
  );
};

export default Index;
