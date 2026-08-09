import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  currentSubscription,
  disablePush,
  enablePush,
  permissionState,
  pushSupport,
} from "@/lib/push.client";
import { sendTestNotification } from "@/lib/push.functions";

export function NotificationSettings({ userId }: { userId: string }) {
  const [support, setSupport] = useState<ReturnType<typeof pushSupport>>("unsupported");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [deviceOn, setDeviceOn] = useState(false);
  const [prefOn, setPrefOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const s = pushSupport();
      const sub = await currentSubscription().catch(() => null);
      const { data } = await supabase
        .from("profiles")
        .select("message_notifications")
        .eq("id", userId)
        .maybeSingle();
      if (!active) return;
      setSupport(s);
      setPermission(permissionState());
      setDeviceOn(Boolean(sub));
      setPrefOn(data?.message_notifications !== false);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const toggleDevice = async (next: boolean) => {
    setBusy(true);
    try {
      if (next) {
        const res = await enablePush();
        setPermission(permissionState());
        if (!res.ok) {
          toast.error(res.error ?? "Could not enable notifications");
          setDeviceOn(false);
          return;
        }
        // Enabling on a device also re-enables the account preference.
        await supabase.from("profiles").update({ message_notifications: true }).eq("id", userId);
        setPrefOn(true);
        setDeviceOn(true);
        toast.success("Notifications enabled on this device");
      } else {
        const res = await disablePush();
        if (!res.ok) {
          toast.error(res.error ?? "Could not disable notifications");
          return;
        }
        setDeviceOn(false);
        toast.success("Notifications disabled on this device");
      }
    } finally {
      setBusy(false);
    }
  };

  const togglePref = async (next: boolean) => {
    setPrefOn(next);
    const { error } = await supabase
      .from("profiles")
      .update({ message_notifications: next })
      .eq("id", userId);
    if (error) {
      setPrefOn(!next);
      toast.error("Could not update setting");
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const res = await sendTestNotification({ data: {} });
      if (res.reason === "no-subscription") {
        toast.error("No registered device yet — enable notifications first.");
      } else if (res.sent === 0) {
        toast.error("Could not deliver to any of your devices. Try re-enabling notifications.");
      } else {
        toast.success(`Test notification sent to ${res.sent} of ${res.devices} device(s)`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Test failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mt-6 space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          {deviceOn && prefOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold">Message notifications</h2>
          <p className="text-xs text-muted-foreground">
            Get alerted about new messages even when x8pulse is closed or in the background.
          </p>
        </div>
      </div>

      {support === "unsupported" && (
        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          This browser doesn&apos;t support push notifications. On iPhone, add x8pulse to your Home Screen first.
        </p>
      )}
      {support === "insecure" && (
        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          Push notifications need a secure (https) connection.
        </p>
      )}
      {permission === "denied" && (
        <p className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
          Notifications are blocked for this site. Allow them in your browser settings, then enable again here.
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="push-device">Enable on this device</Label>
          <p className="text-xs text-muted-foreground">Registers this browser/device for push.</p>
        </div>
        <div className="flex items-center gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <Switch
            id="push-device"
            checked={deviceOn}
            disabled={!ready || busy || support !== "supported"}
            onCheckedChange={toggleDevice}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="push-pref">Message alerts for my account</Label>
          <p className="text-xs text-muted-foreground">Applies to all of your registered devices.</p>
        </div>
        <Switch id="push-pref" checked={prefOn} disabled={!ready} onCheckedChange={togglePref} />
      </div>

      <Button variant="outline" className="w-full" onClick={test} disabled={testing || !deviceOn}>
        {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        Send a test notification
      </Button>
    </div>
  );
}
