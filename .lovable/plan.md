# Pulse in-app Dynamic Island

## Goal
Add a compact, Android-only island at the top of Pulse. It will expand briefly for live activity, collapse when idle, and never cover the chat header or message controls.

## What it will show
- **New messages:** sender avatar/name and a short preview; tapping opens that conversation.
- **Photo uploads:** an uploading state, completion confirmation, and failure state without showing fake percentage values.
- **Typing:** the active person or group member typing, using the existing live typing signal.
- **Connection:** connected, reconnecting, and offline states from the existing realtime connection.

## Interaction and appearance
- Match Pulse’s black/red neon styling with a compact pill, subtle glow, and smooth expand/collapse motion.
- Position below the Android status-bar safe area and keep it above app content without changing the existing layout.
- Prioritize urgent states: connection issue, upload, new message, then typing.
- Auto-collapse temporary updates; keep reconnecting/offline visible until recovered.
- Respect reduced-motion settings and provide readable labels for accessibility.
- Show only on Android phone-sized screens inside Pulse; desktop and other platforms remain unchanged.

## Implementation
- Add one reusable island component plus a small state coordinator for event priority, timers, and tap actions.
- Extend the existing message notification hook to report incoming-message details to the island while preserving browser/native notifications and toasts.
- Pass island updates into the active chat for the existing typing broadcasts and photo upload lifecycle.
- Track realtime subscription state to surface connected/reconnecting/offline status without adding backend tables or changing messaging behavior.
- Add a focused mobile style block using existing Pulse tokens and verify that the island does not cause overflow or overlap.

## Validation
- Verify new-message tap navigation, typing transitions, photo upload success/failure, and reconnect recovery.
- Check Android-sized viewports, long sender/message text, safe-area placement, reduced motion, and no horizontal overflow.
- Confirm the project build remains clean and existing chat, notification, upload, and desktop behavior are unchanged.