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

The Android shell forwards system Back presses to the web app, which owns chat/list navigation and exit confirmation so APK and phone-browser behavior stay aligned.

Android voice recording relies on Capacitor's WebChromeClient to request microphone runtime access when recording begins; keep RECORD_AUDIO and MODIFY_AUDIO_SETTINGS declared in the generated manifest to preserve that flow and existing file pickers.

GIF search and share tracking use authenticated TanStack server functions through the linked KLIPY gateway so connector credentials never reach the browser.
