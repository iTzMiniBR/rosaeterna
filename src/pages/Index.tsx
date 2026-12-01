import AsciiRose from "@/components/AsciiRose";
import PixelText from "@/components/PixelText";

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
      <AsciiRose className="rose-bloom absolute inset-0 h-full w-full animate-fade-in" />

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

      {/* title — top right */}
      <header className="pointer-events-none absolute right-4 top-6 flex flex-col items-end gap-3 text-right sm:right-8 sm:top-9 md:right-14 md:top-12 md:gap-4">
        <span className="animate-pixel-in font-mono text-[8px] uppercase tracking-[0.45em] text-[var(--blush)]/55 sm:text-[9px] md:text-[10px]">
          exposição nº 01
        </span>

        <div
          className="animate-pixel-in [--px:2.6px] sm:[--px:3.2px] md:[--px:4px] lg:[--px:5px]"
          style={{ animationDelay: "180ms" }}
        >
          <PixelText
            align="right"
            lines={[
              { text: "ROSA", color: "#ffe6f3" },
              { text: "EM PIXELS", color: "#ff9ec8" },
            ]}
            glow="rgba(255, 70, 150, 0.55)"
          />
        </div>

        <div className="animate-pixel-in h-[3px] w-14 bg-[var(--rose)]/70 sm:w-20" style={{ animationDelay: "260ms" }} />

        <p
          className="animate-pixel-in max-w-[11rem] font-mono text-[8px] uppercase leading-[1.9] tracking-[0.3em] text-[var(--blush)]/45 sm:max-w-[13rem] sm:text-[9px] md:max-w-[15rem] md:text-[10px]"
          style={{ animationDelay: "340ms" }}
        >
          cada pétala, um caractere
        </p>
      </header>

      {/* verse — bottom left */}
      <footer className="pointer-events-none absolute bottom-6 left-4 flex flex-col gap-3 sm:bottom-9 sm:left-8 md:bottom-12 md:left-14 md:gap-4">
        <div
          className="animate-pixel-in [--px:2.1px] sm:[--px:2.6px] md:[--px:3.2px] lg:[--px:4px]"
          style={{ animationDelay: "420ms" }}
        >
          <PixelText
            lines={[
              { text: "ROSA ETERNA,", color: "#ffe6f3" },
              { text: "JAMAIS SECA -", color: "#ff9ec8" },
              { text: "ASSIM COMO", color: "#d8b4fe" },
              { text: "MEU AMOR.", color: "#d8b4fe" },
            ]}
            lineGap={3}
            glow="rgba(255, 70, 150, 0.45)"
          />
        </div>

        <span
          className="animate-pixel-in font-mono text-[8px] uppercase tracking-[0.34em] text-[var(--blush)]/40 sm:text-[9px] md:text-[10px]"
          style={{ animationDelay: "600ms" }}
        >
          · toque para semear ·
        </span>
      </footer>
    </main>
  );
};

export default Index;
