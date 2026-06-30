import { useEffect, useState } from "react";
import { getAvatarUrl, initials } from "@/lib/chat";
import { cn } from "@/lib/utils";

interface AvatarProps {
  path?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  onClick?: () => void;
}

export function Avatar({ path, name, size = 40, className, onClick }: AvatarProps) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (path) getAvatarUrl(path).then((u) => active && setUrl(u));
    else setUrl(null);
    return () => { active = false; };
  }, [path]);

  return (
    <div
      onClick={onClick}
      className={cn(
        "shrink-0 overflow-hidden rounded-full grid place-items-center font-semibold select-none",
        "bg-accent text-accent-foreground",
        onClick && "cursor-pointer",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {url ? (
        <img src={url} alt={name ?? "avatar"} className="h-full w-full object-cover" draggable={false} />
      ) : (
        <span>{initials(name)}</span>
      )}
    </div>
  );
}
