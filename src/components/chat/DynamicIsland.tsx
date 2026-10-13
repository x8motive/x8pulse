import { useEffect, useState } from "react";
import { Check, Loader2, MessageCircle, WifiOff, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "./Avatar";
import { profileBadgeLabel } from "@/lib/profileBadges";
import { resetIsland, useDynamicIsland } from "@/hooks/useDynamicIsland";

export function DynamicIsland() {
  const [android, setAndroid] = useState(false);
  const activity = useDynamicIsland();
  useEffect(() => {
    const screen = window.matchMedia("(max-width: 767px)");
    const update = () => setAndroid(/Android/i.test(navigator.userAgent) && screen.matches);
    update();
    screen.addEventListener("change", update);
    return () => { screen.removeEventListener("change", update); resetIsland(); };
  }, []);
  if (!android) return null;
  const Icon = activity?.busy ? Loader2 : activity?.kind === "connection" ? WifiOff : activity?.kind === "upload" ? ImageIcon : activity ? MessageCircle : Check;
  const content = <>
    {activity?.kind === "message" ? <Avatar path={activity.avatar} name={activity.title} size={28} /> : activity ? <Icon className={activity.busy ? "island-spinner" : ""} /> : <img className="pulse-island__logo" src="/icon-192.png" alt="" />}
    {activity ? <span className="pulse-island__copy">
      <span className="pulse-island__title">{activity.title}{activity.userId && profileBadgeLabel(activity.userId) && <span className="pulse-island__badge">{profileBadgeLabel(activity.userId)}</span>}</span>
      {activity.detail && <span className="pulse-island__detail">{activity.detail}</span>}
    </span> : <span className="pulse-island__idle">Pulse</span>}
    {activity?.kind === "typing" && <span className="typing-dots"><i /><i /><i /></span>}
  </>;
  return <div className="pulse-island-slot">
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{activity ? `${activity.title}. ${activity.detail ?? ""}` : "Pulse"}</div>
    {activity?.action ? <Button variant="ghost" className="pulse-island" data-expanded="true" aria-label={`Open conversation with ${activity.title}`} onClick={activity.action}>{content}</Button> : <div className="pulse-island" data-expanded={Boolean(activity)}>{content}</div>}
  </div>;
}