---
paths:
  - "server/logins.ts"
  - "server/routes/logins.ts"
  - "web/Logins.tsx"
  - "ios/Taskdesk/LoginsView.swift"
  - "ios/Taskdesk/VaultView.swift"
  - "ios/Taskdesk/MacView.swift"
  - "kit/lib/signin.mjs"
  - "server/googlesignin.ts"
  - "server/googlesignin.test.ts"
  - "kit/test/signin.test.mjs"
  - "electron/oauthcallback.cjs"
  - "server/oauthcallback.ts"
---

`server/logins.ts` (multiplayer): Connectors (formerly called Logins), a person's connector logins and stored keys from their taskdesk (names and states, never a value), grouped by how each connector signs in (`groupOf`: Browser logins, API keys, Google and Microsoft accounts, Protected, Without sign-in; the kit's `gateway status` gives each connector's key names, account and protected flag), with "Replace key" right on an API-key connector and the keys no connector uses under "Other keys"; what broke (a notice in the app and a push, once per break; a key connector whose key is not stored counts too), the iPhone return (`taskdesk://logins`). API `routes/logins.ts`, UI `web/Logins.tsx` (⇧L, sidebar warning) and `ios/Taskdesk/LoginsView.swift` (Settings → Access → Connectors, in-app sign-in with ASWebAuthenticationSession). Settings → Access → Protected is `VaultView.swift` (protected connectors only; the Mac is Settings → Your Mac, `MacView.swift`). Google account connectors the kit keeps (`loginable` in `gateway status`; `taskdesk max-age <name> <days>` ends the sign-in after N days, `kit/lib/signin.mjs`: the token file goes, never a revoke) are broken when signed out, also told on WhatsApp (`notifyWhatsApp`); their "Sign in again" is `server/googlesignin.ts`: a ticket page `/oauth/google/<connector>` runs `taskdesk login --fresh` as the person and clicks through Google's pages in their server browser (the kit's Desktop client only redirects to localhost, out of reach for a phone), then returns like `oauthCallback`; a password/passkey page stops it with the tab left open. Tests `server/googlesignin.test.ts`, `kit/test/signin.test.mjs`. A connector sign-in comes back to `https://<public name>/oauth/cb/<person>/<connector>` (`signinRedirect` in `server/routes/connectors.ts`; never the server's name on its Taskdesk network, which a browser cannot open). Only when the server has no such name (reached through its Taskdesk network only, the install script's default; a public name always wins, since an own OAuth app is registered with it and the kit keeps its client per redirect) the desktop app's listener is used, and the start answers `loopback: true`: the app listens once on `http://127.0.0.1:<free port>/oauth/cb` (`electron/oauthcallback.cjs`, IPC `oauth-callback:start`/`cancel`/`done`), offers it as `redirect` to `POST /api/logins/login` (`loopbackRedirect`: only that form, never Taskdesk's own ports; without `loopback: true` the page closes it again), counts only the answer with the started sign-in's state (`oauth-callback:expect`), tries the last port first and hands the address the browser came back to to `POST /api/logins/finish` (`loopbackCallback`, `takeSignin`: the person's own sign-in, single use, 15 min). A browser or the phone app on such a server gets "Sign in from the desktop app". The catalog shows "Connected" only for a connector that is not `needs-login`; Connect on one that waits for its sign-in only starts the sign-in. Tests `server/oauthcallback.test.ts`, `server/kit.test.ts`, `electron/oauthcallback.test.cjs`.

See also (notes that name the same files; read them before you change shared rules): `http-server-routes`, `mac-guard`, `protected-connectors`.
