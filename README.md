# ULTRON

A local-first personal voice assistant dashboard. It keeps its own simple persistent memory on this device and routes AI/voice requests through a server so provider credentials never reach the browser.

## Start

1. Copy `.env.example` to `.env` and add provider credentials.
2. Run `pnpm start` from this directory.
3. Open `http://localhost:3000`.

## Integrations

- **ElevenLabs:** Add `ELEVENLABS_API_KEY`; the supplied voice identifier can be changed with `ELEVENLABS_VOICE_ID`.
- **Gemini:** Add `GEMINI_API_KEY` for conversations.
- **Markets:** Add `FINNHUB_API_KEY` for live snapshots. Market content is informational, not investment advice.
- **Google Calendar / YouTube Analytics:** Both need OAuth consent, redirect handling, encrypted token storage, and their respective Google APIs enabled. Their panels are intentionally connection-ready rather than pretending they are authorized.
- **Phone calls:** The dial action uses the device’s `tel:` handler; placing calls always stays under user control.

For production, add authentication, encrypted database-backed memory, OAuth callback routes, calendar/YouTube API scopes, audit logs, and a confirmation step for any external action.
