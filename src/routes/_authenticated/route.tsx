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
    let { data } = await supabase.auth.getSession();
    // Never log out on an expired access token: try refreshing with the stored
    // refresh token first (covers long inactivity / flaky network on wake).
    if (!data.session) {
      for (let i = 0; i < 3 && !data.session; i++) {
        const r = await supabase.auth.refreshSession().catch(() => null);
        if (r?.data.session) { data = { session: r.data.session }; break; }
        await new Promise((res) => setTimeout(res, 600));
        data = (await supabase.auth.getSession()).data;
      }
    }
    if (!data.session) throw redirect({ to: "/auth" });
    return { user: data.session.user };
  },
  component: () => <Outlet />,
});
