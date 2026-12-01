import AsciiRose from "@/components/AsciiRose";
import PixelText from "@/components/PixelText";
import { PixelDivider, PixelSprig } from "@/components/PixelVine";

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

      {/* pixel vines framing the corners */}
      <div className="pointer-events-none absolute left-2 top-1 opacity-40 [--px:1.6px] sm:[--px:2px] md:[--px:2.3px]">
        <PixelSprig color="#ff9ec8" className="rotate-[132deg]" delay={700} />
      </div>
      <div className="pointer-events-none absolute bottom-1 right-2 opacity-40 [--px:1.6px] sm:[--px:2px] md:[--px:2.3px]">
        <PixelSprig color="#c9a7ff" className="rotate-[-48deg]" delay={820} />
      </div>

      {/* title — top right */}
      <header className="pointer-events-none absolute right-3 top-5 flex flex-col items-end gap-3 text-right sm:right-7 sm:top-7 md:right-12 md:top-10 md:gap-4">
        <div className="opacity-70 [--px:1.7px] sm:[--px:2.1px] md:[--px:2.6px]">
          <PixelDivider color="#ff9ec8" delay={120} />
        </div>

        <div
          className="animate-pixel-in [--px:1.9px] sm:[--px:2.3px] md:[--px:2.8px] lg:[--px:3.4px]"
          style={{ animationDelay: "140ms" }}
        >
          <PixelText
            align="right"
            lines={[
              { text: "UMA FLOR", color: "#ffe6f3" },
              { text: "PARA UMA ROSA", color: "#ff9ec8" },
            ]}
            glow="rgba(255, 70, 150, 0.5)"
          />
        </div>

        <div className="opacity-90 [--px:1.9px] sm:[--px:2.4px] md:[--px:3px]">
          <PixelDivider color="#ff9ec8" delay={320} />
        </div>
      </header>

      {/* verse — bottom left */}
      <footer className="pointer-events-none absolute bottom-5 left-3 flex flex-col gap-3 sm:bottom-8 sm:left-7 md:bottom-10 md:left-12 md:gap-4">
        <div className="opacity-90 [--px:1.7px] sm:[--px:2.1px] md:[--px:2.6px]">
          <PixelDivider color="#ff9ec8" delay={460} />
        </div>

        <div
          className="animate-pixel-in [--px:1.7px] sm:[--px:2px] md:[--px:2.4px] lg:[--px:3px]"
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
            glow="rgba(255, 70, 150, 0.4)"
          />
        </div>
      </footer>
    </main>
  );
};

export default Index;
