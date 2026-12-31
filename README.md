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

## Tech

Static site built with HTML, CSS, vanilla JavaScript, and Canvas. No backend or build step required.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/`.

## Deploy

Upload the project folder to Vercel or any static host. No build command is needed.

## Notes

- Browsers may require one tap or click before audio can play.
- Song files are stored in `couples/` and `relatives/`, and mapped in `songs.js`.
