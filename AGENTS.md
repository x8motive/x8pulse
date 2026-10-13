<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

Mobile opening state uses a shared `OpeningSplash` in both the authenticated navigation wait and chat session hydration so the same animation stays visible until chat is ready.

Use the shared frontend activity coordinator for the chat-mounted Dynamic Island; existing realtime and upload signals feed it without introducing native dependencies or service-worker caching.
Persist island vertical offsets per account in browser storage and reserve its live height in the mobile chat grid; cap the offset on short screens to preserve chat and composer space.
