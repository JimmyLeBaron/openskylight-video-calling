# Video Calling Extension for OpenSkyLight

Self-contained OpenSkyLight extension providing a clean launcher and incoming call overlay for:

- **FaceTime** via [OpenBubbles](https://openbubbles.app/) (`app.openbubbles.OpenBubbles` Flatpak)
- **Google Meet** via Chromium / installed Chrome web app
- **Facebook Messenger** via Chromium / installed Chrome web app

Includes:

- **Calls** page with large launcher cards and live service readiness badges
- **Video Calling** Home tile for one-tap app launching
- Full-screen **incoming call overlay** driven by Linux desktop notifications (`org.freedesktop.Notifications` over D-Bus) that wakes the screensaver and stays quiet during sleep schedules
- Per-service enable/disable toggles under **Settings → Extensions → Video Calling**

## Installation

Install directly from GitHub in OpenSkyLight:
**Settings → Extensions → Install from GitHub** (`JimmyLeBaron/openskylight-video-calling`).

Then open **Home → Edit → Add tile → Video Calling** to place the quick-launch tile on your dashboard.

## Linux Kiosk Prerequisites

- **FaceTime:** Install the OpenBubbles Flatpak (`app.openbubbles.OpenBubbles`) and complete sign-in.
- **Google Meet / Messenger:** Install Chromium (`/usr/bin/chromium`) and sign in. Optionally install Google Meet or Messenger as Chromium web apps (PWAs) so they launch in their dedicated app windows; otherwise they open in Chromium app mode automatically.

## Development

```bash
npm run build
npm test
```
