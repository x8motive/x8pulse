import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useProfile } from "@/hooks/useAuth";
import { ChatList, type ChatListItem } from "@/components/chat/ChatList";
import { ChatView } from "@/components/chat/ChatView";
import { UserSearch } from "@/components/chat/UserSearch";
import { Avatar } from "@/components/chat/Avatar";
import { AvatarPreview } from "@/components/chat/AvatarPreview";
import { AuroraBackground } from "@/components/chat/AuroraBackground";
import { Button } from "@/components/ui/button";
import { LogOut, Users, User as UserIcon, MessageCircleHeart, Bell, X, Download } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getOrCreateDirectConversation } from "@/lib/chat.functions";
import { usePresenceHeartbeat } from "@/hooks/usePresence";
import { useMessageNotifications } from "@/hooks/useMessageNotifications";
import { useWebPush } from "@/hooks/useWebPush";
import { useNativePush } from "@/hooks/useNativePush";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { profileBadgeLabel } from "@/lib/profileBadges";
import { NewGroupDialog } from "@/components/chat/NewGroupDialog";
import { OpeningSplash } from "@/components/chat/OpeningSplash";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { resolveMobileBack } from "@/lib/mobileBack";




export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [
    { title: "Chats | Pulse" },
    { name: "description", content: "Your private conversations in Pulse." },
    { property: "og:title", content: "Chats | Pulse" },
    { property: "og:description", content: "Your private conversations in Pulse." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ChatPage,
});

interface ActiveChat {
  conversationId: string;
  otherUserId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  members?: Record<string, string>;
}

function ChatPage() {
  const { user, loading: authLoading } = useAuth();
  const { profile } = useProfile(user?.id);
  const navigate = useNavigate();
  const [active, setActive] = useState<ActiveChat | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const lastListBackAt = useRef<number | null>(null);


  usePresenceHeartbeat(user?.id);

  const openConversationById = async (conversationId: string) => {
    if (!user) return;
    const { data: conv } = await supabase.from("conversations").select("is_group, name").eq("id", conversationId).maybeSingle();
    if (conv?.is_group) { await openGroup(conversationId, conv.name ?? "Group"); return; }
    const { data: member } = await supabase
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .neq("user_id", user.id)
      .maybeSingle();
    if (!member) return;
    const { data: prof } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("id", member.user_id)
      .maybeSingle();
    if (!prof) return;
    setActive({
      conversationId,
      otherUserId: prof.id,
      username: prof.username,
      displayName: prof.display_name,
      avatarUrl: prof.avatar_url,
    });
  };

  const openGroup = async (conversationId: string, name: string) => {
    if (!user) return;
    const { data: mems } = await supabase.from("conversation_members").select("user_id").eq("conversation_id", conversationId).neq("user_id", user.id);
    const ids = (mems ?? []).map((m) => m.user_id);
    const { data: profs } = ids.length ? await supabase.from("profiles").select("id, display_name").in("id", ids) : { data: [] };
    const members: Record<string, string> = {};
    for (const p of profs ?? []) members[p.id] = p.display_name;
    setActive({ conversationId, otherUserId: "", username: "", displayName: name, avatarUrl: null, members });
  };

  useMessageNotifications(user?.id, {
    activeConversationId: active?.conversationId ?? null,
    onOpenConversation: openConversationById,
  });

  const { permission, subscribe } = useWebPush(user?.id);
  useNativePush(user?.id, openConversationById);
  const [pushDismissed, setPushDismissed] = useState(false);
  const { canInstall, install } = useInstallPrompt();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    if (!isPhone) return;

    const handleBack = () => {
      const result = resolveMobileBack(Boolean(active), Date.now(), lastListBackAt.current);
      lastListBackAt.current = result.lastListBackAt;

      if (result.action === "return-to-chat-list") {
        setActive(null);
      } else if (result.action === "confirm-exit") {
        setExitPromptOpen(true);
      } else {
        const nativeBridge = (window as Window & { PulseNative?: { exitApp?: () => void } }).PulseNative;
        if (nativeBridge?.exitApp) {
          nativeBridge.exitApp();
        } else {
          window.close();
          if (window.history.length > 1) window.history.go(-1);
        }
      }
    };

    const handlePopState = () => {
      handleBack();
      window.history.pushState({ pulseBackGuard: true }, "", window.location.href);
    };

    window.history.pushState({ pulseBackGuard: true }, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pulse-native-back", handleBack);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pulse-native-back", handleBack);
    };
  }, [active]);

  // Deep link from a push notification click: /chat?c=<conversationId>
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!user || deepLinked.current) return;
    const cid = new URLSearchParams(window.location.search).get("c");
    if (!cid) return;
    deepLinked.current = true;
    void openConversationById(cid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);


  // Auth is enforced by the `_authenticated` layout gate — no extra redirect
  // here, otherwise the initial `user === null` from `useAuth` bounces to /auth
  // and creates a redirect loop with the auth page.
  if (!user) return authLoading ? <OpeningSplash /> : null;


  const selectExisting = (it: ChatListItem) => {
    setActive({
      conversationId: it.conversationId,
      otherUserId: it.otherUserId,
      username: it.username,
      displayName: it.displayName,
      avatarUrl: it.avatarUrl,
      members: it.isGroup ? it.members : undefined,
    });
  };

  const startConversation = async (otherUserId: string) => {
    try {
      const { conversationId } = await getOrCreateDirectConversation({ data: { otherUser: otherUserId } });
      const { data: prof } = await supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", otherUserId).maybeSingle();
      if (!prof) return;
      setActive({
        conversationId,
        otherUserId: prof.id,
        username: prof.username,
        displayName: prof.display_name,
        avatarUrl: prof.avatar_url,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start conversation");
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const exitApp = () => {
    setExitPromptOpen(false);
    const nativeBridge = (window as Window & { PulseNative?: { exitApp?: () => void } }).PulseNative;
    if (nativeBridge?.exitApp) {
      nativeBridge.exitApp();
      return;
    }
    window.close();
    if (window.history.length > 1) window.history.go(-1);
  };

  const openPreview = (url: string | null) => { setPreviewUrl(url); setPreviewOpen(true); };

  return (
    <div className="flex h-full w-full gap-2 overflow-hidden bg-[#050505] p-2 md:gap-3 md:p-3">
      {/* Sidebar */}
      <aside
        ref={sidebarRef}
        className={cn(
          "cyber-sidebar relative z-10 flex flex-col overflow-hidden w-full md:w-[280px] lg:w-[320px] xl:w-[360px] md:shrink-0",
          active ? "hidden md:flex" : "flex",
        )}
      >

        <div className="relative z-10 flex items-center gap-3 px-4 py-3">
          <Avatar path={profile?.avatar_url} name={profile?.display_name} size={40} onClick={() => openPreview(profile?.avatar_url ?? null)} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg flex items-center gap-1.5">
              <span className="wordmark">Pulse</span>
              <MessageCircleHeart className="h-4 w-4 text-primary" />
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="wordmark-sub truncate text-[11px]">@{profile?.username}</span>
              {profileBadgeLabel(user.id) && (
                <span className="shrink-0 text-[9px] font-semibold text-emerald-400">{profileBadgeLabel(user.id)}</span>
              )}
            </div>
          </div>
          <Button size="icon" variant="ghost" onClick={() => navigate({ to: "/profile" })} aria-label="Profile">
            <UserIcon className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" onClick={signOut} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative z-10 p-3">
          <div className="cyber-search">
            <UserSearch currentUserId={user.id} onSelect={startConversation} onQueryChange={setSearchQuery} />
          </div>
          <Button size="sm" variant="ghost" className="mt-2 w-full justify-start gap-2 text-xs" onClick={() => setGroupOpen(true)}>
            <Users className="h-4 w-4 text-primary" /> New group
          </Button>
        </div>

        {canInstall && (
          <div className="relative z-10 mx-3 mt-3 flex items-center gap-2 rounded-xl border border-[rgba(255,23,68,0.3)] bg-[rgba(255,23,68,0.07)] px-3 py-2 text-xs">
            <Download className="h-4 w-4 shrink-0 text-primary" />
            <span className="flex-1 text-muted-foreground">Install Pulse as an app</span>
            <Button size="sm" className="h-7 px-2 text-xs" onClick={() => void install()}>Install</Button>
          </div>
        )}

        {permission === "default" && !pushDismissed && (
          <div className="relative z-10 mx-3 mt-3 flex items-center gap-2 rounded-xl border border-[rgba(255,23,68,0.3)] bg-[rgba(255,23,68,0.07)] px-3 py-2 text-xs">
            <Bell className="h-4 w-4 shrink-0 text-primary" />
            <span className="flex-1 text-muted-foreground">Get notified of new messages</span>
            <Button size="sm" className="h-7 px-2 text-xs" onClick={() => void subscribe()}>Enable</Button>
            <button aria-label="Dismiss" className="text-muted-foreground" onClick={() => setPushDismissed(true)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}


        {searchQuery.trim() === "" && (
          <div className="relative z-10 mx-2 my-2 flex-1 overflow-y-auto scrollbar-thin">
            <ChatList currentUserId={user.id} activeConversationId={active?.conversationId ?? null} onSelect={selectExisting} />
          </div>
        )}

      </aside>

      {/* Chat pane */}
      <main className={cn("neon-edge-l relative flex-1 min-w-0 overflow-hidden", active ? "flex" : "hidden md:flex")}>
        <AuroraBackground />

        <div className="relative z-10 flex flex-1 min-w-0">
          {active ? (
            <ChatView
              key={active.conversationId}
              conversationId={active.conversationId}
              currentUserId={user.id}
              other={{
                id: active.otherUserId,
                username: active.username,
                displayName: active.displayName,
                avatarUrl: active.avatarUrl,
              }}
              group={active.members ? { members: active.members } : undefined}
              onBack={() => setActive(null)}
              onOpenProfilePic={openPreview}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center px-8">
              <div className="grid h-20 w-20 place-items-center rounded-3xl border border-[rgba(255,23,68,0.4)] bg-[rgba(255,23,68,0.08)] text-primary shadow-[0_0_60px_rgba(255,23,68,0.35)]">
                <MessageCircleHeart className="h-10 w-10" />
              </div>
              <h2 className="mt-6 text-2xl font-semibold">Your conversations live here</h2>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Search a username to start a new chat, or pick an existing one from the list.
              </p>
            </div>
          )}
        </div>
      </main>


      <NewGroupDialog open={groupOpen} onOpenChange={setGroupOpen} onCreated={(id, name) => void openGroup(id, name)} />
      <AvatarPreview path={previewUrl} open={previewOpen} onOpenChange={setPreviewOpen} />
      <AlertDialog
        open={exitPromptOpen}
        onOpenChange={(open) => {
          setExitPromptOpen(open);
          if (!open) lastListBackAt.current = null;
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Do you want to exit?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No</AlertDialogCancel>
            <AlertDialogAction onClick={exitApp}>Yes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
