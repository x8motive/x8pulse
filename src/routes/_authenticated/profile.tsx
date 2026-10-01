import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useProfile } from "@/hooks/useAuth";
import { Avatar } from "@/components/chat/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Camera, Trash2, LogOut, Loader2 } from "lucide-react";
import { compressImage, clearAvatarCache } from "@/lib/chat";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [
    { title: "Profile | Pulse" },
    { name: "description", content: "Manage your Pulse profile." },
    { property: "og:title", content: "Profile | Pulse" },
    { property: "og:description", content: "Manage your Pulse profile." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile, refresh } = useProfile(user?.id);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name);
      setUsername(profile.username);
    }
  }, [profile]);

  if (!user) return null;

  const save = async () => {
    const uname = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(uname)) return toast.error("Username must be 3–20 lowercase letters, digits, or _");
    if (displayName.trim().length < 1) return toast.error("Display name required");
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: displayName.trim(), username: uname }).eq("id", user.id);
    setSaving(false);
    if (error) {
      if (error.code === "23505") return toast.error("Username already taken");
      return toast.error(error.message);
    }
    toast.success("Profile updated");
    refresh();
  };

  const uploadAvatar = async (file: File) => {
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
    setUploading(true);
    try {
      const blob = await compressImage(file, 512, 0.85);
      const path = `${user.id}/avatar.jpg`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw error;
      clearAvatarCache(path);
      await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
      toast.success("Profile picture updated");
      refresh();
    } catch (e) {
      toast.error("Upload failed: " + (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const removeAvatar = async () => {
    if (!profile?.avatar_url) return;
    await supabase.storage.from("avatars").remove([profile.avatar_url]);
    clearAvatarCache(profile.avatar_url);
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
    toast.success("Profile picture removed");
    refresh();
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="min-h-full bg-background">
      <header className="flex items-center gap-3 border-b bg-card/80 backdrop-blur px-4 py-3 sticky top-0 z-10">
        <button onClick={() => navigate({ to: "/chat" })} className="grid h-9 w-9 place-items-center rounded-full hover:bg-accent">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-semibold">Profile</h1>
      </header>

      <div className="mx-auto max-w-md px-4 py-8">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <Avatar path={profile?.avatar_url} name={profile?.display_name} size={128} />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-1 right-1 grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg hover:opacity-90 disabled:opacity-50"
              aria-label="Change picture"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadAvatar(f);
              e.target.value = "";
            }}
          />
          {profile?.avatar_url && (
            <Button variant="ghost" size="sm" onClick={removeAvatar} className="text-destructive hover:text-destructive">
              <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove picture
            </Button>
          )}
        </div>

        <div className="mt-8 space-y-4 rounded-2xl border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="dn">Display name</Label>
            <Input id="dn" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="un">Username</Label>
            <Input id="un" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} maxLength={20} />
            <p className="text-xs text-muted-foreground">3–20 chars, lowercase letters, digits, underscore.</p>
          </div>
          <Button onClick={save} disabled={saving} className="w-full">
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>

        <Button variant="outline" onClick={signOut} className="mt-6 w-full">
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}
