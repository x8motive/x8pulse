import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Pulse | Private messaging" },
    { name: "description", content: "Open Pulse to connect through private conversations." },
    { property: "og:title", content: "Pulse | Private messaging" },
    { property: "og:description", content: "Open Pulse to connect through private conversations." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/chat" });
  },
});
// touch
