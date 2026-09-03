import chatBg from "@/assets/chat-bg-neon.webp";

/**
 * Chat-area backdrop: red/black neon network artwork behind the conversation
 * pane only, dimmed with a dark overlay + vignette so messages stay readable.
 *
 * Rendered as a single static composited layer (one element, stacked
 * backgrounds) so scrolling/typing never repaints four separate layers.
 */
export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        contain: "strict",
        transform: "translateZ(0)",
        backgroundColor: "#050505",
        backgroundImage: [
          "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.85) 100%)",
          "linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0.55))",
          `url(${chatBg})`,
        ].join(", "),
        backgroundSize: "cover, cover, cover",
        backgroundPosition: "center, center, center",
        backgroundRepeat: "no-repeat, no-repeat, no-repeat",
      }}
    />
  );
}
