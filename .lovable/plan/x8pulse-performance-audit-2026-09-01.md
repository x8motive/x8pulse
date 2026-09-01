# x8pulse Performance Audit

Read-only diagnosis. No code changed. Findings are ordered by expected impact, each with code evidence and a concrete fix. Current bottlenecks and future scale risks are separated at the end.

## P0 — Full message refetch on every realtime event

Evidence (`src/components/chat/ChatView.tsx`): the conversation channel handler calls `loadMessages()` on every `messages` change, every `message_reactions` change (unfiltered — any reaction in the whole database), and `loadMessages().then(markRead)` on inserts. `loadMessages` selects **all** messages for the conversation with no limit, then issues a second `.in("message_id", ids)` reactions query over every message id.

Impact: one new message in a 500-message thread = 2 full-table round trips + a new array identity for every message, so React re-renders every `MessageBubble`. Both participants do this simultaneously. This is the dominant cause of send/receive lag and of the message list stuttering.

Fix:
- Apply the realtime payload incrementally: INSERT appends the row, UPDATE patches by id, DELETE removes. Reserve a full reload for reconnect only.
- Add `filter: conversation_id=eq.<id>` semantics for reactions by subscribing to reactions of the open conversation only (or maintaining a per-message reaction map updated from the payload).
- Paginate history: `.order("created_at", { ascending: false }).limit(50)` plus load-older on scroll.
- Drop the `markRead` write on every incoming message; debounce to once per few seconds and only while the tab is visible.

## P0 — ChatList reloads the entire inbox on every message anywhere

Evidence (`src/components/chat/ChatList.tsx`): the channel subscribes to `messages`, `conversations`, and `conversation_members` with **no filters** and calls `load()` for each event. `load()` runs 5 sequential/parallel queries, and the unread count query pulls **every message row in every conversation** (`select("conversation_id, created_at, sender_id").in("conversation_id", convIds)`) and counts client-side.

Impact: while a chat is open, each keystroke-sent message triggers a full inbox rebuild in the sidebar in addition to the ChatView reload — roughly 7 queries per message. The unread query grows linearly with total message history and will become the single heaviest request in the app.

Fix:
- Compute unread server-side: one `head: true, count: "exact"` query per conversation, or a single SQL/RPC/server function returning `conversation_id, unread_count` using `created_at > last_read_at`.
- Update the list from the realtime payload (bump preview + timestamp + unread for the affected conversation) instead of calling `load()`.
- Debounce any remaining full reload to ~500 ms trailing.

## P0 — Notification hook subscribes to every message in the database

Evidence (`src/hooks/useMessageNotifications.ts`): `postgres_changes` on `public.messages` with no filter, plus a `profiles` lookup per notification. RLS limits what is delivered, but the client still holds a third global message subscription alongside ChatView and ChatList — three channels all reacting to the same insert.

Impact: 3× realtime fan-out per message, 3 independent re-render cascades. Also a per-notification profile fetch that is never cached.

Fix: keep one message subscription at the page level and let ChatView/ChatList/notifications consume it via context or a small store. Cache sender profiles in a `Map`.

## P1 — Expensive always-on CSS glow

Evidence (`src/styles.css`): `.neon-frame::before`, `.cyber-sidebar::before`, `.neon-edge-b/-t::after` each apply stacked `drop-shadow(0 0 20px) drop-shadow(0 0 50px) drop-shadow(0 0 80px)` with `will-change: filter`. `html { zoom: 1.25 }` forces the whole document into a scaled paint path.

Impact: large-radius `filter` on full-height elements is a per-frame GPU/raster cost that shows up as scroll jank and slow resize, independent of network. `zoom` on `html` compounds it by invalidating layout at non-integer scale.

Fix: replace the 3-layer `drop-shadow` with one or two `box-shadow`/`radial-gradient` layers (already done for chat cards, not for frames/edges), drop `will-change: filter` on static elements, and confine the glow to fixed-size pseudo-elements rather than full-panel ones.

## P1 — 1.5 MB PNG background

Evidence: `src/assets/chat-bg-neon.png.asset.json` reports `size: 1577102` bytes, `image/png`, rendered via `background-image` in `AuroraBackground.tsx` with two overlay layers on top.

Impact: ~1.5 MB on first paint of the chat pane, decoded at full resolution behind a 55% black overlay + vignette that discard most of its detail.

Fix: serve a WebP/AVIF variant at display resolution (a ≤200 KB file is indistinguishable under that overlay), and bake the dark overlay into the asset to remove two composited layers.

## P1 — Unmemoized message list

Evidence (`src/components/chat/MessageBubble.tsx` is not wrapped in `React.memo`; `ChatView` passes fresh arrow-function props `onReact`, `onReply`, `onEdit`, `onDelete` per render). `replyMap` and `grouped` recompute on every `messages` identity change, which is every realtime event.

Impact: every bubble re-renders — including `date-fns` `format` calls and Popover subtrees — on any change anywhere in the thread.

Fix: `React.memo` the bubble with an id/updated-at comparison, hoist handlers into `useCallback` keyed by message id, and keep grouping incremental.

## P2 — Avatar signed-URL churn

Evidence (`src/components/chat/Avatar.tsx` + `src/lib/chat.ts`): each `Avatar` calls `getAvatarUrl` in an effect. The cache is keyed by path with a 55-minute TTL, which is good, but the first render of a list issues one `createSignedUrl` request per distinct avatar, and the header/list/search all mount separate instances.

Impact: minor today; a burst of storage calls on inbox open.

Fix: batch with `createSignedUrls` (plural) for the whole visible list, or make the `avatars` bucket public-read for avatar paths only.

## P2 — Presence heartbeat write amplification

Evidence (`src/hooks/usePresence.ts`): every client `UPDATE`s `profiles.last_seen` every 30 s, and `usePresenceMap` subscribes to **all** `profiles` UPDATE events and filters client-side. `ChatView` and `ChatList` each create their own presence channel.

Impact: N users = 2N writes/min, and each write is broadcast to every connected client, which then re-renders. This is a realtime amplification pattern that scales as O(N²).

Fix: use Supabase Realtime Presence (ephemeral, no DB writes) instead of `last_seen` polling, or raise the heartbeat to 60–120 s and subscribe to a single shared presence channel.

## P2 — Push send loop is serial

Evidence (`src/lib/push.functions.ts`): `for (const sub of subs)` awaits an insert plus a `fetch` to the push endpoint per device, sequentially, inside the request that the sender awaits indirectly.

Impact: negligible for 1:1 with 1–2 devices; grows linearly and can approach Worker CPU/time limits with many devices or group chats.

Fix: `Promise.allSettled` over subscriptions, and bulk-insert the `push_deliveries` rows in one statement.

## P3 — Message search / list query shape

Evidence (`src/components/chat/UserSearch.tsx`): `ilike("username", "%term%")` — the leading wildcard cannot use `profiles_username_idx (text_pattern_ops)`, so it is a sequential scan.

Impact: none at current row counts; becomes a slow query in the thousands of profiles.

Fix: prefix search (`term%`) to use the existing index, or add a `pg_trgm` GIN index if substring matching is required.

## Database state (verified)

Indexes already present and correct: `messages(conversation_id, created_at)`, `message_reactions(message_id)`, `conversation_members(user_id)`, `conversations(last_message_at DESC)`, `push_subscriptions(user_id) WHERE enabled`. **The database is not the bottleneck — the client query volume is.** No index work is needed; the fix is to stop issuing redundant queries.

## Current bottlenecks vs future scale risks

Current (felt today, single conversation, small data):
- Full refetch per realtime event (P0 ×2) — the main source of lag
- Triple message subscription (P0)
- Stacked `drop-shadow` glow + `html { zoom }` (P1)
- 1.5 MB PNG (P1)
- Unmemoized bubbles (P1)

Future scale risks (fine now, break later):
- Unbounded message load with no pagination
- Client-side unread counting over all history
- Presence heartbeat write/broadcast amplification (O(N²))
- Serial push fan-out
- Leading-wildcard username search
- `push_deliveries` grows unbounded with no retention policy

## Suggested execution order

1. Incremental realtime updates in `ChatView` + message pagination
2. Server-side unread counts + payload-driven `ChatList` updates
3. Single shared message subscription
4. CSS glow simplification and image optimization
5. `React.memo` + `useCallback` on the message list
6. Presence via Realtime Presence, batched avatar URLs, parallel push
