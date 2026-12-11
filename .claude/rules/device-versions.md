---
paths:
  - server/devices.ts
  - web/devices.ts
---

Settings › General › Versions: the Taskdesk version and update channel (stable, beta, edge) of every device of the person, so one look shows whether server, desktop apps and phones are on one track (docs/RELEASING.md, "One track"). `GET /api/devices` (`server/routes/update.ts`) returns this server (or this computer) first, then the devices heard from in the last 30 days, per person, kept in `<data>/seen-devices.json` (`server/devices.ts`, tested). Sources: phones through the `GET /api/track` call they already make (iPhone at start and on Settings › Server, Android on its Server page and Settings row), with `version`, `device` and `name` from newer builds (`TrackSource.deviceQuery` on iOS, `Api.track` on Android); a phone's channel is what its build can be on (`phoneChannels` in `server/track.ts`); an older build without `device` is one row per platform, replaced once the phone sends its id. A Mac's own service: its hello on the computer channel (`server/macagent.ts` sends version, commit and channel; recorded in `server/macchannel.ts`, Macs only: Windows and Linux computers are the desktop app). A desktop app: `POST /api/devices/seen` from its page (`web/App.tsx`, `deviceId()` in localStorage). Rows and labels: `web/devices.ts` (tested); a device not on the server's channel gets a warning badge.
