/**
 * Decorative curves, double-rim accent, and 5-petal sakura bloom inspired by
 * the Vietnam Japan University (VJU) crest.
 * Supports light, dark, and crimson button surfaces using 60/30/10 tokens only.
 */
export type VjuOrnamentTone = "onPrimary" | "onLight" | "onDark";

const TONE_CLASSES: Record<VjuOrnamentTone, { root: string; waveOpacity: number; strokeOpacity: number; flowerOpacity: number }> = {
  onPrimary: {
    root: "text-primary-on-dark/32",
    waveOpacity: 0.34,
    strokeOpacity: 0.85,
    flowerOpacity: 0.58,
  },
  onLight: {
    root: "text-primary/28",
    waveOpacity: 0.28,
    strokeOpacity: 0.72,
    flowerOpacity: 0.62,
  },
  onDark: {
    root: "text-primary-on-dark/28",
    waveOpacity: 0.22,
    strokeOpacity: 0.72,
    flowerOpacity: 0.52,
  },
};

export function VjuButtonOrnament({
  variant = "pill",
  tone = "onPrimary",
}: {
  variant?: "pill" | "circle" | "header";
  tone?: VjuOrnamentTone;
}) {
  if (variant === "circle") {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 44 44"
        fill="none"
        className="pointer-events-none absolute inset-0 size-full text-primary-on-dark/35 transition-transform duration-300 group-hover:scale-105"
      >
        <circle cx="22" cy="22" r="18.5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.55" />
        <path
          d="M6 16C12 8.5 22 6.5 32 10.5C35.5 11.9 38.2 14 40 16.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <g fill="currentColor" fillOpacity="0.5" transform="translate(31.5 11.5) scale(0.75)">
          <ellipse cx="0" cy="-3.2" rx="1.4" ry="2.4" />
          <ellipse cx="3" cy="-1" rx="1.4" ry="2.4" transform="rotate(72 3 -1)" />
          <ellipse cx="1.9" cy="2.6" rx="1.4" ry="2.4" transform="rotate(144 1.9 2.6)" />
          <ellipse cx="-1.9" cy="2.6" rx="1.4" ry="2.4" transform="rotate(216 -1.9 2.6)" />
          <ellipse cx="-3" cy="-1" rx="1.4" ry="2.4" transform="rotate(288 -3 -1)" />
        </g>
      </svg>
    );
  }

  if (variant === "header") {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 288 44"
        preserveAspectRatio="none"
        fill="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-11 w-full text-primary/12"
      >
        <path
          d="M0 12C54 2 118 22 184 9C226 1 260 4 288 11V0H0V12Z"
          fill="currentColor"
        />
        <path
          d="M0 14C56 4 120 24 186 11C228 3 262 6 288 13"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.75"
        />
      </svg>
    );
  }

  const palette = TONE_CLASSES[tone];

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 180 44"
      preserveAspectRatio="none"
      fill="none"
      className={`pointer-events-none absolute inset-0 size-full transition-transform duration-300 group-hover:translate-x-0.5 ${palette.root}`}
    >
      {/* Flowing top silk/lotus wave */}
      <path
        d="M-6 13C30 2 68 18 112 7C140 0 162 3 186 11V0H-6V13Z"
        fill="currentColor"
        fillOpacity={palette.waveOpacity}
      />
      <path
        d="M-4 14.5C32 3.5 70 19.5 114 8.5C142 1.5 164 4.5 186 12.5"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeOpacity={palette.strokeOpacity}
      />
      {/* Delicate bottom-left lotus petal arc */}
      <path
        d="M8 44C22 36 42 35 60 44"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeOpacity={palette.strokeOpacity * 0.55}
      />
      {/* Crisp 5-petal sakura bloom near top-right curve */}
      <g fill="currentColor" fillOpacity={palette.flowerOpacity} transform="translate(154 11) scale(0.92)">
        <ellipse cx="0" cy="-3.4" rx="1.45" ry="2.6" />
        <ellipse cx="3.2" cy="-1" rx="1.45" ry="2.6" transform="rotate(72 3.2 -1)" />
        <ellipse cx="2" cy="2.8" rx="1.45" ry="2.6" transform="rotate(144 2 2.8)" />
        <ellipse cx="-2" cy="2.8" rx="1.45" ry="2.6" transform="rotate(216 -2 2.8)" />
        <ellipse cx="-3.2" cy="-1" rx="1.45" ry="2.6" transform="rotate(288 -3.2 -1)" />
      </g>
    </svg>
  );
}
