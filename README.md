# New Year Fireworks

A personalized New Year fireworks experience you can send to someone special.

## What it does

- Choose who the show is for: **Couples** or **Family & Loved Ones**.
- Preview and select one of three songs for each category.
- Copy a shareable link with the selected category and song.
- Recipients see a real-time countdown gate to `12:00 AM, January 1, 2027` in their local timezone.
- At midnight, a 5-second countdown flows into fireworks, synchronized captions, and a themed finale:
  - Couples: rose palette and a huge heart firework.
  - Family & Loved Ones: gold palette and a large golden bloom finale.
- Every page shows the `Made by LOKI` watermark bottom-right.

## Music and sound

- `resources/bg_music.m4a` loops at low volume with a fade-in on the home lobby, picker, and show waiting gate.
- Home and picker share one client-side app, so background music keeps playing without stopping or restarting when moving between them.
- Background music pauses while a picker preview plays and resumes from the same position when the preview stops.
- On show pages, background music fades out and stops 10 seconds before the crowd countdown.
- The mute button appears on home, countdown gate, and fireworks display. It mutes background music, countdown audio, the show song, and firework sound effects. Mute state resets on refresh.
- Picker preview and show songs use the offsets in `songs.js`: Love Wave to Earth `2s`, As It Was `4s`, Ain't In LA `56s`.

## Tech

Static site built with HTML, CSS, vanilla JavaScript, and Canvas. No backend or build step required.

- `index.html`: home lobby.
- `pick.html`, `pick.js`: category picker, preview player, and share link.
- `couples/`, `relatives/`: show pages and show config.
- `resources/`: static assets and media:
  - `resources/icons/`: mute icons.
  - `resources/sounds/`: countdown and firework sound effects.
  - `resources/couples/`, `resources/relatives/`: show songs.
  - `resources/bg_music.m4a`: looping background music.
  - `resources/favicon.svg`, `resources/og-image.png`: browser icon and social preview image.
- `show.js`: countdown, fireworks canvas, captions, finale, show audio, and mute integration.
- `songs.js`: song library and start offsets.
- `lobby.js`: background music persistence, mute API, and home/picker client-side navigation.
- `styles.css`: shared styling, responsive layout, and reduced-motion support.
- `vercel.json`: security headers, HTTPS/HSTS, and long-lived audio/icon caching for Vercel.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/`.

## Deploy to Vercel (free Hobby tier)

1. Import this repository into Vercel.
2. Use the **Other** framework preset with no build command and no output directory override. The site is served directly from the repository root.
3. Deploy. `vercel.json` applies CSP, security headers, HSTS, and audio/icon cache headers automatically.
4. `.vercelignore` keeps Markdown notes out of the deployed static artifact.
5. After the first production deployment, update canonical/Open Graph URL fields and add `sitemap.xml` using the final production domain, then redeploy.

The Hobby tier is intended for personal, non-commercial projects. Check current Vercel bandwidth and usage limits before sharing widely, since audio files make up most of the site size.

## Timing reference

- Gate hides at `MIDNIGHT - 5.14s`; only the crowd countdown `5, 4, 3, 2, 1` shows in the final five seconds.
- `resources/sounds/new_year_countdown_9s.mp3` is 9.000 seconds long.
- Fireworks show starts from wall-clock midnight.
- Captions start around `12:00:03.86` local time, when the cheer audio ends.

## Rollback

No database or build step is involved, so rollback only switches to an earlier static deployment.

- In Vercel Dashboard, open the project, go to **Deployments**, choose the last known-good deployment, open its menu, and select **Promote to Production** (or **Instant Rollback** if shown).
- Alternatively, with Vercel CLI linked to the project, run `vercel rollback <deployment-url>`.
- After rollback, verify `/`, `/pick.html`, `/couples/`, and `/relatives/` load and audio plays.

## Audio rights

The owner has confirmed hosting and sharing permission for the six show song files in `resources/couples/` and `resources/relatives/` and for `resources/bg_music.m4a`. Replace the files if that permission changes.
