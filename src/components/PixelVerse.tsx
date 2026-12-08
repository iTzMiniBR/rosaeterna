/** decorative pixel rule: small blocks fading out, diamond in the middle */
const RULE = [
  { w: 4, a: 0.2 },
  { w: 5, a: 0.35 },
  { w: 6, a: 0.55 },
  { w: 9, a: 0.9 },
  { w: 6, a: 0.55 },
  { w: 5, a: 0.35 },
  { w: 4, a: 0.2 },
];

const PixelRule = () => (
  <div aria-hidden className="flex items-center gap-[4px]">
    {RULE.map((block, i) => (
      <span
        key={i}
        className="block"
        style={{
          width: block.w,
          height: i === 3 ? 9 : block.w,
          backgroundColor: i === 3 ? "#ffd0e6" : "#ff9ec8",
          opacity: block.a,
        }}
      />
    ))}
  </div>
);

const PixelVerse = () => (
  <div className="flex flex-col items-start gap-2 sm:gap-3">
    <PixelRule />

    <p
      className="font-script text-[1.2rem] leading-[1.5] text-[#ffe6f3] sm:text-[1.5rem] md:text-[1.8rem]"
      style={{
        textShadow:
          "0 0 20px rgba(255, 60, 140, 0.5), 0 2px 0 rgba(10, 3, 18, 0.55)",
      }}
    >
      Uma <span className="text-[#ff5aa5]">flor</span> eterna,
      <br />
      que jamais secará;
      <br />
      <span className="text-[#d8b4fe]">em silêncio, além do tempo.</span>
    </p>

    <PixelRule />
  </div>
);

export default PixelVerse;
