import { useEffect, useState } from "react";
import AsciiRose from "@/components/AsciiRose";

const CLICKS_NEEDED = 5;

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
  const [clicks, setClicks] = useState(0);
  const [letterOpen, setLetterOpen] = useState(false);

  const remaining = Math.max(0, CLICKS_NEEDED - clicks);

  const handleTap = () => {
    setClicks((current) => Math.min(CLICKS_NEEDED, current + 1));
  };

  useEffect(() => {
    if (clicks >= CLICKS_NEEDED) setLetterOpen(true);
  }, [clicks]);

  useEffect(() => {
    if (!letterOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLetterOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [letterOpen]);

  const closeLetter = () => {
    setLetterOpen(false);
    setClicks(0);
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[var(--ink)]">
      {/* drifting ascii dust */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {DRIFT.map((d, i) => (
          <span
            key={i}
            className={`absolute animate-drift font-mono ${d.size} select-none text-[var(--blush)]`}
            style={{
              left: d.left,
              top: d.top,
              animationDelay: d.delay,
              animationDuration: d.duration,
              opacity: 0.35,
            }}
          >
            {d.char}
          </span>
        ))}
      </div>

      {/* the rose */}
      <AsciiRose
        onTap={handleTap}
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

      {/* click counter — top centre */}
      {clicks > 0 && !letterOpen && (
        <div className="pointer-events-none absolute left-1/2 top-5 z-10 -translate-x-1/2">
          <div className="flex items-center gap-2.5 rounded-full border border-[#ff9ec8]/40 bg-[#170a26]/85 px-4 py-2 shadow-[0_10px_30px_-12px_rgba(255,60,140,0.7)] backdrop-blur-sm">
            <span className="font-arial text-[9px] uppercase tracking-[0.3em] text-[#ffd7ea]/65">
              {remaining === 1 ? "falta" : "faltam"}
            </span>
            <span
              key={remaining}
              className="animate-pop font-arial text-[0.95rem] font-semibold leading-none text-[#ff9ec8]"
            >
              {remaining}
            </span>
            <span className="font-arial text-[9px] uppercase tracking-[0.3em] text-[#ffd7ea]/65">
              {remaining === 1 ? "clique" : "cliques"}
            </span>
          </div>
        </div>
      )}

      {/* verse — bottom left */}
      <footer className="pointer-events-none absolute bottom-6 left-4 flex max-w-[20rem] flex-col items-start gap-2 text-left sm:bottom-9 sm:left-8 md:bottom-12 md:left-12">
        <p
          className="animate-pixel-in font-arial text-[0.75rem] leading-[1.7] tracking-[0.1em] text-[#ffe6f3]/85 sm:text-[0.9rem] md:text-[1rem]"
          style={{ animationDelay: "420ms", textShadow: "0 0 20px rgba(255, 70, 150, 0.28)" }}
        >
          Uma rosa eterna, jamais secará
          <span className="mt-1 block text-[#d8b4fe]">Assim como meu amor</span>
        </p>
      </footer>

      {/* the letter */}
      {letterOpen && (
        <div
          onClick={closeLetter}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0512]/60 px-5 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Carta"
            onClick={(event) => event.stopPropagation()}
            className="animate-letter-in relative w-full max-w-[23rem] overflow-hidden rounded-[1.5rem] border border-[#ff9ec8]/55 bg-[#fdf4f9] px-6 pb-6 pt-8 text-left shadow-[0_30px_80px_-20px_rgba(255,60,140,0.65)]"
          >
            <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[#ff419d]" />

            <p className="font-arial text-[9px] uppercase tracking-[0.36em] text-[#c31a6f]">
              carta para você
            </p>

            <h2 className="mt-3 font-arial text-[1.15rem] font-normal leading-[1.35] text-[#2a0d1f]">
              Uma rosa que nunca seca
            </h2>

            <div aria-hidden className="my-4 h-px w-full bg-[#2a0d1f]/10" />

            <p className="font-arial text-[0.82rem] leading-[1.8] text-[#3a1526] sm:text-[0.875rem]">
              Se esta rosa jamais seca, é porque alguém continua tocando nela.
              Cinco toques bastaram para ela florescer outra vez — e é assim que
              o meu amor se comporta: não murcha, não cansa, não vai embora.
            </p>

            <p className="mt-4 text-right font-arial text-[0.78rem] italic text-[#c31a6f]">
              com amor.
            </p>

            <button
              type="button"
              onClick={closeLetter}
              className="mt-5 w-full rounded-full bg-[#c31a6f] px-4 py-2.5 font-arial text-[10px] uppercase tracking-[0.3em] text-[#fff3f9] transition hover:bg-[#a8145e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff419d]/60"
            >
              guardar a carta
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default Index;
