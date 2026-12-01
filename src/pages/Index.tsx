import AsciiRose from "@/components/AsciiRose";

const DRIFT = [
  { char: "·", left: "8%", top: "72%", delay: "0s", duration: "22s", size: "text-3xl" },
  { char: ".", left: "18%", top: "28%", delay: "3s", duration: "26s", size: "text-2xl" },
  { char: "+", left: "79%", top: "64%", delay: "6s", duration: "24s", size: "text-xl" },
  { char: "·", left: "88%", top: "34%", delay: "1.5s", duration: "30s", size: "text-4xl" },
  { char: "`", left: "34%", top: "14%", delay: "9s", duration: "28s", size: "text-2xl" },
  { char: "·", left: "62%", top: "82%", delay: "4.5s", duration: "25s", size: "text-2xl" },
  { char: ".", left: "48%", top: "88%", delay: "11s", duration: "32s", size: "text-3xl" },
  { char: "+", left: "71%", top: "18%", delay: "7.5s", duration: "27s", size: "text-lg" },
  { char: "·", left: "12%", top: "48%", delay: "13s", duration: "31s", size: "text-xl" },
  { char: ".", left: "92%", top: "78%", delay: "5s", duration: "29s", size: "text-2xl" },
];

const Index = () => {
  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[var(--ink)]">
      {/* deep night wash with magenta and violet blooms */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 52% at 50% 46%, rgba(96, 18, 74, 0.55) 0%, rgba(20, 6, 32, 0) 70%)," +
            "radial-gradient(42% 36% at 8% 6%, rgba(112, 22, 96, 0.45) 0%, rgba(112, 22, 96, 0) 72%)," +
            "radial-gradient(44% 40% at 94% 92%, rgba(70, 20, 112, 0.5) 0%, rgba(70, 20, 112, 0) 74%)," +
            "radial-gradient(38% 32% at 92% 8%, rgba(150, 26, 86, 0.32) 0%, rgba(150, 26, 86, 0) 70%)," +
            "radial-gradient(40% 36% at 4% 96%, rgba(40, 16, 76, 0.55) 0%, rgba(40, 16, 76, 0) 74%)",
        }}
      />

      {/* halo behind the rose */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[118vmin] w-[118vmin] -translate-x-1/2 -translate-y-1/2 animate-breathe rounded-full"
        style={{
          background:
            "radial-gradient(40% 40% at 50% 48%, rgba(255, 60, 140, 0.22) 0%, rgba(255, 60, 140, 0.07) 42%, rgba(255, 60, 140, 0) 72%)," +
            "radial-gradient(20% 20% at 50% 44%, rgba(255, 214, 230, 0.16) 0%, rgba(255, 214, 230, 0) 70%)",
        }}
      />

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
              opacity: 0.4,
            }}
          >
            {d.char}
          </span>
        ))}
      </div>

      {/* the rose */}
      <AsciiRose className="rose-bloom absolute inset-0 h-full w-full animate-fade-in" />

      {/* grain + vignette */}
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(118% 96% at 50% 50%, rgba(8, 2, 16, 0) 42%, rgba(6, 1, 12, 0.82) 100%)",
        }}
      />

      {/* frame */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-4 rounded-[2rem] border border-[rgba(255, 120, 180, 0.18)] sm:inset-7"
      />
    </main>
  );
};

export default Index;
