/**
 * Clean, dark backdrop for the chat pane.
 *
 * Deep black with a very subtle abstract red edge bloom — no imagery,
 * no grain, no heavy animation. The neon accent lives on borders instead.
 */
export function AuroraBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Faint red edge bloom (very subtle, keeps text readable) */}
      <div
        className="absolute inset-x-0 top-0 h-40"
        style={{
          background:
            "linear-gradient(to bottom, rgba(255,23,68,0.07), transparent)",
        }}
      />
      <div
        className="absolute inset-y-0 left-0 w-40"
        style={{
          background:
            "linear-gradient(to right, rgba(255,23,68,0.08), transparent)",
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.8) 100%)",
        }}
      />
    </div>
  );
}
