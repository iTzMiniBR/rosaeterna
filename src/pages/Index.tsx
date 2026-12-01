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
    <main className="relative min-h-screen w-full overflow-hidden bg-[var(--cream)]">
      {/* soft pink blooms hugging the edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(38% 34% at 6% 4%, rgba(247, 205, 216, 0.55) 0%, rgba(247, 205, 216, 0) 70%)," +
            "radial-gradient(42% 38% at 96% 92%, rgba(246, 190, 205, 0.5) 0%, rgba(246, 190, 205, 0) 72%)," +
            "radial-gradient(34% 30% at 92% 6%, rgba(252, 226, 214, 0.6) 0%, rgba(252, 226, 214, 0) 70%)," +
            "radial-gradient(40% 36% at 4% 96%, rgba(250, 214, 222, 0.5) 0%, rgba(250, 214, 222, 0) 72%)",
        }}
      />

      {/* halo behind the rose */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[115vmin] w-[115vmin] -translate-x-1/2 -translate-y-1/2 animate-breathe rounded-full"
        style={{
          background:
            "radial-gradient(46% 46% at 50% 46%, rgba(255, 245, 240, 0.95) 0%, rgba(253, 233, 232, 0.6) 40%, rgba(253, 245, 238, 0) 72%)," +
            "radial-gradient(24% 24% at 50% 42%, rgba(254, 88, 146, 0.13) 0%, rgba(254, 88, 146, 0) 70%)",
        }}
      />

      {/* drifting ascii dust */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {DRIFT.map((d, i) => (
          <span
            key={i}
            className={`absolute animate-drift font-mono ${d.size} select-none text-[var(--rose)]`}
            style={{
              left: d.left,
              top: d.top,
              animationDelay: d.delay,
              animationDuration: d.duration,
              opacity: 0.28,
            }}
          >
            {d.char}
          </span>
        ))}
      </div>

      {/* the rose */}
      <AsciiRose className="absolute inset-0 h-full w-full animate-fade-in" />

      {/* paper grain + vignette */}
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 100% at 50% 50%, rgba(253, 245, 238, 0) 45%, rgba(233, 205, 200, 0.34) 100%)",
        }}
      />

      {/* frame */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-4 rounded-[2rem] border border-[rgba(202, 138, 152, 0.22)] sm:inset-7"
      />
    </main>
  );
};

export default Index;
