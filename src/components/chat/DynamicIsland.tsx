import { useEffect, useState, type CSSProperties } from "react";
import { Check, Loader2, MessageCircle, WifiOff, ImageIcon, SlidersHorizontal, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar } from "./Avatar";
import { profileBadgeLabel } from "@/lib/profileBadges";
import { resetIsland, useDynamicIsland } from "@/hooks/useDynamicIsland";

export function DynamicIsland({ userId }: { userId: string }) {
  const [android, setAndroid] = useState(false);
  const [position, setPosition] = useState(0);
  const storageKey = `pulse-island-position:${userId}`;
  const activity = useDynamicIsland();
  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(storageKey));
      setPosition(Number.isFinite(saved) ? Math.min(100, Math.max(0, saved)) : 0);
    } catch { setPosition(0); }
  }, [storageKey]);
  const changePosition = (value: number) => {
    setPosition(value);
    try { window.localStorage.setItem(storageKey, String(value)); } catch { /* Position still works when storage is unavailable. */ }
  };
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
  return <div className="pulse-island-slot" style={{ "--island-offset": `${position * 0.2}dvh` } as CSSProperties}>
    <div className="pulse-island-row">
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{activity ? `${activity.title}. ${activity.detail ?? ""}` : "Pulse"}</div>
    {activity?.action ? <Button variant="ghost" className="pulse-island" data-expanded="true" aria-label={`Open conversation with ${activity.title}`} onClick={activity.action}>{content}</Button> : <div className="pulse-island" data-expanded={Boolean(activity)}>{content}</div>}
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="pulse-island-settings" aria-label="Island position" title="Island position"><SlidersHorizontal className="h-4 w-4" /></Button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-60 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <label id="island-position-label" className="text-sm font-semibold">Vertical position</label>
          <Button variant="ghost" size="icon" aria-label="Reset island to top" title="Reset to top" onClick={() => changePosition(0)}><RotateCcw className="h-4 w-4" /></Button>
        </div>
        <Slider aria-labelledby="island-position-label" min={0} max={100} step={1} value={[position]} onValueChange={([value]) => { if (value !== undefined) changePosition(value); }} />
        <div className="flex justify-between text-xs text-muted-foreground"><span>Top</span><output>{position}%</output><span>Lower</span></div>
      </PopoverContent>
    </Popover>
    </div>
  </div>;
}