import AsciiRose from "@/components/AsciiRose";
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
      <header className="pointer-events-none absolute right-4 top-6 flex flex-col items-end gap-3 text-right sm:right-8 sm:top-8 md:right-12 md:top-10 md:gap-4">
        <div className="opacity-70 [--px:1.6px] sm:[--px:2px] md:[--px:2.4px]">
          <PixelDivider color="#ff9ec8" delay={120} />
        </div>

        <h1
          className="animate-pixel-in font-arial text-[1.05rem] font-light leading-[1.3] tracking-[0.14em] text-[#ffe6f3] sm:text-[1.35rem] md:text-[1.7rem] lg:text-[2rem]"
          style={{ animationDelay: "160ms", textShadow: "0 0 26px rgba(255, 70, 150, 0.35)" }}
        >
          Uma Flor
          <span className="mt-1 block font-normal tracking-[0.16em] text-[#ff9ec8]">
            para uma Rosa
          </span>
        </h1>

        <div className="opacity-90 [--px:1.8px] sm:[--px:2.3px] md:[--px:2.8px]">
          <PixelDivider color="#ff9ec8" delay={320} />
        </div>
      </header>

      {/* verse — bottom left */}
      <footer className="pointer-events-none absolute bottom-6 left-4 flex flex-col gap-3 sm:bottom-9 sm:left-8 md:bottom-11 md:left-12 md:gap-4">
        <div className="opacity-90 [--px:1.6px] sm:[--px:2px] md:[--px:2.4px]">
          <PixelDivider color="#ff9ec8" delay={460} />
        </div>

        <p
          className="animate-pixel-in max-w-[15rem] font-arial text-[0.75rem] leading-[1.7] tracking-[0.1em] text-[#ffe6f3]/85 sm:max-w-[19rem] sm:text-[0.9rem] md:max-w-[24rem] md:text-[1rem]"
          style={{ animationDelay: "420ms", textShadow: "0 0 20px rgba(255, 70, 150, 0.28)" }}
        >
          Rosa eterna, jamais seca —
          <span className="mt-1 block text-[#d8b4fe]">assim como meu amor.</span>
        </p>
      </footer>
    </main>
  );
};

export default Index;
