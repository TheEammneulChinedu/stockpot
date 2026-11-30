/** Concept B, "Stock pot": a pot with rising bars inside, the tallest in jade. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="19" y="17" width="7" height="13" rx="2" fill="var(--harbor)" />
      <rect x="28.5" y="11" width="7" height="19" rx="2" fill="var(--harbor)" />
      <rect x="38" y="4" width="7" height="26" rx="2" fill="var(--cobalt)" />
      <rect x="7" y="26" width="50" height="7" rx="3.5" fill="var(--harbor)" />
      <path d="M11 33 H53 V40 a15 15 0 0 1 -15 15 H26 a15 15 0 0 1 -15 -15 Z" fill="var(--harbor)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <LogoMark />
      <span
        className="wordmark-text"
        style={{
          fontFamily: '"Archivo Variable", var(--font-display)',
          fontStretch: "125%",
          fontWeight: 800,
          fontSize: 19,
          letterSpacing: "-0.03em",
          color: "var(--harbor)",
        }}
      >
        stock<span style={{ color: "var(--jade-display)" }}>pot</span>
      </span>
    </span>
  );
}
