# ULTRON // Executive Voice OS

A full-stack personal executive voice assistant powered by **Gemini** + **ElevenLabs**, built with **React + Vite + Express + built-in `node:sqlite`**.

## Features
- **Voice Core:** Reactive audio orb, Push-to-Talk & Hands-Free Web Speech loop, and ElevenLabs TTS (with browser `speechSynthesis` fallback).
- **Gemini Neural Brain:** Multi-turn tool calling across Memory, Pre-Market Stocks, YouTube Analytics, Calendar, and Calls/Meetings.
- **Calls & Meetings Copilot:** Outbound dialer (`tel:` + optional Twilio PSTN), live meeting speech capture, and Gemini summary/action-item extraction.
- **Pre-Market Stock Reports:** Live Yahoo Finance quote scanning (+ optional Finnhub backup), watchlist management, sparklines, and spoken AI briefings.
- **YouTube Creator Analytics:** YouTube Data API v3 integration with 7D/28D/90D telemetry and Gemini content strategy insights (demo fallback when unconfigured).
- **Calendar Sync:** Local SQLite schedule + external `.ics` feed and Google Calendar OAuth sync.
- **Persistent Memory Vault:** Categorized, searchable, pinnable SQLite memory injected into Gemini's context.
- **Public Deployment Passcode Gate:** Optional `ULTRON_PASSCODE` protection using signed HttpOnly sessions so public deployments stay locked to authorized users.

---

## Quick Cloud Deploy

### Option 1: Deploy to Render (1-Click Blueprint)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/rakeshkumarkx-creator/ultron-voice-assistant)

1. Click **Deploy to Render** above (uses `render.yaml`).
2. Add your `GEMINI_API_KEY` and `ELEVENLABS_API_KEY` when prompted.
3. Render automatically generates a random `ULTRON_PASSCODE` — view or edit it anytime in **Render Dashboard → Environment → `ULTRON_PASSCODE`** to unlock the UI.
4. *(Optional)* Attach a Render Persistent Disk mounted at `/opt/render/project/src/data` if you upgrade from Free tier so SQLite memories persist across restarts.

### Option 2: Deploy to Railway / Fly.io (Docker)
This repo includes a production `Dockerfile` (Node 22 + pnpm + `ULTRON_DATA_DIR=/data`) and `railway.json`:
1. Create a new project from `rakeshkumarkx-creator/ultron-voice-assistant`.
2. Set environment variables: `ULTRON_PASSCODE`, `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`.
3. Mount a persistent volume at `/data` so `ultron.db` persists across redeploys.

---

## Local Development

Requires **Node.js >= 22.12** (for built-in `node:sqlite`) and **pnpm**.

```bash
cp .env.example .env
pnpm install
pnpm build
pnpm start
```

Open `http://localhost:3847`.

### Environment Variables
| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (default `3847`) |
| `ULTRON_PASSCODE` | Optional access PIN/passcode gate for public deployments |
| `ULTRON_DATA_DIR` | Directory where `ultron.db` is stored (default `./data`) |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Default `gemini-3-flash-preview` |
| `ELEVENLABS_API_KEY` | ElevenLabs API key |
| `ELEVENLABS_VOICE_ID` | ElevenLabs Voice ID (default `pNInz6obpgDQGcFmaJgB`) |
| `YOUTUBE_API_KEY` | Optional YouTube Data API v3 key |
| `YOUTUBE_CHANNEL_ID` | YouTube `@handle` or `UC...` channel ID |
| `FINNHUB_API_KEY` | Optional Finnhub market backup key |
| `GOOGLE_CALENDAR_ICS_URL` | Optional `.ics` feed URL for calendar sync |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | Optional PSTN outbound calling |
