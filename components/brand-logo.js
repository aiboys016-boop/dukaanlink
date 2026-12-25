"use client";

/**
 * Pitho Bazaar brand mark — shopping bag + Himalayan peaks + sun.
 * Pure inline SVG so it works offline and inside sandboxed previews.
 */
export function BrandMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Pitho Bazaar logo"
      className={className}
      style={{ display: "block", flex: "0 0 auto" }}
    >
      <rect x="2" y="2" width="44" height="44" rx="13" fill="var(--primary)" />
      <circle cx="34" cy="14" r="4.2" fill="var(--secondary)" />
      <path
        d="M6 38 L17.5 21.5 L25 31 L30 24 L42 38 Z"
        fill="var(--primary-tint)"
        opacity="0.95"
      />
      <path d="M17.5 21.5 L21.4 27 L13.6 27 Z" fill="#ffffff" opacity="0.85" />
      <path
        d="M6 38 H42"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}

export function BrandWordmark({ size = 22 }) {
  return (
    <span className="brand-mark" style={{ fontSize: size }}>
      Pitho<span className="accent">Bazaar</span>
    </span>
  );
}
