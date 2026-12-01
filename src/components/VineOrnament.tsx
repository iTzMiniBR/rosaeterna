import type { CSSProperties } from "react";

type OrnamentProps = {
  className?: string;
  delay?: number;
};

const vineDelay = (delay: number) =>
  ({ "--vine-delay": `${delay}ms` }) as CSSProperties;

/**
 * One half of the horizontal flourish, drawn from the centre outwards
 * (centre sits at x = 80). Rendered twice, the second copy mirrored.
 */
const DIVIDER_HALF = (
  <>
    <path className="vine-line" d="M80 8C70 8 66 3.6 56 4.6 47 5.6 46 11 37 10.4 30 10 29 6.6 22 7.6" />
    <path className="vine-line" d="M22 7.6C16 8.3 12.6 6.4 11.4 3.6" />
    <path
      className="vine-leaf"
      d="M0 0c4-3.6 8.6-3.6 11 0-2.4 3.6-7 3.6-11 0Z"
      transform="translate(53.4 -1.3) rotate(-28)"
    />
    <path
      className="vine-leaf"
      d="M0 0c3.4-3 7.4-3 9.4 0-2 3-6 3-9.4 0Z"
      transform="translate(34.4 12.4) rotate(26)"
    />
    <path
      className="vine-leaf"
      d="M0 0c3-2.6 6.6-2.6 8.4 0-1.8 2.6-5.4 2.6-8.4 0Z"
      transform="translate(63.6 9.6) rotate(64)"
    />
    <circle className="vine-leaf" cx="11.4" cy="3.6" r="1.15" />
    <circle className="vine-leaf" cx="45.6" cy="4" r="0.9" />
    <circle className="vine-leaf" cx="37" cy="10.4" r="0.9" />
  </>
);

export const VineDivider = ({ className = "", delay = 0 }: OrnamentProps) => {
  return (
    <svg
      viewBox="0 0 160 16"
      className={`vine-glow ${className}`}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={vineDelay(delay)}
    >
      <g className="vine-leaf" fill="currentColor" stroke="none">
        <path d="M80 3.1 86.2 8 80 12.9 73.8 8Z" />
      </g>
      <g>{DIVIDER_HALF}</g>
      <g transform="translate(160 0) scale(-1 1)">{DIVIDER_HALF}</g>
    </svg>
  );
};

/** Small trailing sprig, meant for corners (rotate it as needed). */
export const VineSprig = ({ className = "", delay = 0 }: OrnamentProps) => {
  return (
    <svg
      viewBox="0 0 26 64"
      className={`vine-glow ${className}`}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={vineDelay(delay)}
    >
      <path className="vine-line" d="M13 2C13 15 19 21 16.6 32 14.4 43 6.4 45 6.4 55" />
      <path className="vine-line" d="M6.4 55C6.4 58.4 8.6 60.6 11.8 60.8" />
      <path
        className="vine-leaf"
        d="M0 0c3.6-3.4 8-3.4 10.2 0-2.2 3.4-6.6 3.4-10.2 0Z"
        transform="translate(15.4 15.6) rotate(26)"
      />
      <path
        className="vine-leaf"
        d="M0 0c3.2-3 7.2-3 9.2 0-2 3-6 3-9.2 0Z"
        transform="translate(6.4 33.4) rotate(-38)"
      />
      <path
        className="vine-leaf"
        d="M0 0c2.8-2.6 6.2-2.6 8 0-1.8 2.6-5.2 2.6-8 0Z"
        transform="translate(2.4 46.6) rotate(-64)"
      />
      <circle className="vine-leaf" cx="11.8" cy="60.8" r="1" />
      <circle className="vine-leaf" cx="16.6" cy="32" r="0.85" />
      <circle className="vine-leaf" cx="13" cy="2" r="0.85" />
    </svg>
  );
};
