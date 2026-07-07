/**
 * Lightweight cyberpunk backdrop for the chat pane.
 *
 * Intentionally pure CSS — no canvas, no per-frame JS, no blur filters.
 * Uses layered radial gradients + one slow CSS animation so it stays smooth
 * even on low-end devices.
 */
export function AuroraBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Ambient neon glows (static, GPU-composited) */}
      <div
        className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(circle, rgba(255,23,68,0.18) 0%, rgba(255,23,68,0.05) 45%, transparent 70%)",
        }}
      />
      <div
        className="absolute -right-32 bottom-[-120px] h-[560px] w-[560px] rounded-full opacity-50"
        style={{
          background:
            "radial-gradient(circle, rgba(255,60,90,0.14) 0%, rgba(255,23,68,0.04) 45%, transparent 70%)",
        }}
      />

      {/* Center soft pulse (single cheap animation) */}
      <div
        className="aurora-pulse absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,23,68,0.12) 0%, rgba(255,23,68,0.04) 45%, transparent 70%)",
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.7) 100%)",
        }}
      />
    </div>
  );
}
