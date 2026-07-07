import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Download } from "lucide-react";
import { toast } from "sonner";

interface PhotoPreviewProps {
  url: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function PhotoPreview({ url, open, onOpenChange }: PhotoPreviewProps) {
  const download = async () => {
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      const name = url.split("/").pop()?.split("?")[0] || `photo-${Date.now()}.jpg`;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      toast.error("Download failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden bg-black border-0">
        <div className="relative">
          {url ? (
            <img src={url} alt="Photo" className="w-full h-auto max-h-[85vh] object-contain" />
          ) : (
            <div className="aspect-square grid place-items-center text-muted-foreground">No image</div>
          )}
          {url && (
            <button
              type="button"
              onClick={download}
              className="absolute top-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white hover:bg-primary hover:text-primary-foreground transition-colors shadow-lg backdrop-blur"
              aria-label="Download photo"
              title="Download"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
