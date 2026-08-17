import chatBg from "@/assets/chat-bg.jpg";

/**
 * Chat-area backdrop: clean red/black cosmic artwork behind the conversation
 * pane only, dimmed with a dark overlay + vignette so messages stay readable.
 */
export function AuroraBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050505]" />

      <div
        className="absolute inset-0 bg-cover bg-center opacity-70"
        style={{ backgroundImage: `url(${chatBg})` }}
      />

      {/* Readability overlay */}
      <div className="absolute inset-0 bg-black/60" />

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
