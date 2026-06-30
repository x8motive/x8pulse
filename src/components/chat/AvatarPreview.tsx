import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { getAvatarUrl } from "@/lib/chat";

export function AvatarPreview({ path, open, onOpenChange }: { path: string | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (path && open) getAvatarUrl(path).then(setUrl);
    else setUrl(null);
  }, [path, open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden bg-black border-0">
        {url ? (
          <img src={url} alt="Profile" className="w-full h-auto" />
        ) : (
          <div className="aspect-square grid place-items-center text-muted-foreground">No picture</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
