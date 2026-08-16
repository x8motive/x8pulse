import chatBg from "@/assets/chat-bg.jpg";

/**
 * Cinematic cyberpunk backdrop for the chat pane.
 *
 * Uses the reference artwork as a real background image, layered with a dark
 * translucent overlay + vignette so message text stays highly readable, plus
 * cheap CSS glow layers (no canvas, no per-frame JS, no blur filters).
 */
export function AuroraBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Reference artwork background */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${chatBg})` }}
      />

      {/* Readability overlay */}
      <div className="absolute inset-0 bg-[rgba(5,5,5,0.62)]" />

      {/* Extra red bloom */}
      <div
        className="absolute -left-40 -top-40 h-[560px] w-[560px] rounded-full opacity-70"
        style={{
          background:
            "radial-gradient(circle, rgba(255,23,68,0.28) 0%, rgba(255,23,68,0.08) 45%, transparent 70%)",
        }}
      />
      <div
        className="absolute -right-32 bottom-[-120px] h-[600px] w-[600px] rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(circle, rgba(255,60,90,0.22) 0%, rgba(255,23,68,0.06) 45%, transparent 70%)",
        }}
      />

      {/* Center soft pulse (single cheap animation) */}
      <div
        className="aurora-pulse absolute left-1/2 top-1/2 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,23,68,0.18) 0%, rgba(255,23,68,0.05) 45%, transparent 70%)",
        }}
      />

      {/* Film grain */}
      <div className="film-grain absolute inset-0 opacity-[0.07]" />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.85) 100%)",
        }}
      />
    </div>
  );
}
