import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { OpeningSplash } from "@/components/chat/OpeningSplash";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  pendingMs: 0,
  pendingComponent: OpeningSplash,
  beforeLoad: async () => {
    // Use getSession (reads from localStorage) instead of getUser (network call)
    // to avoid "Failed to fetch" blocking navigation right after sign-in.
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
    return { user: data.session.user };
  },
  component: () => <Outlet />,
});
