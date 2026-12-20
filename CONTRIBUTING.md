# Contributing

Issues and PRs welcome.

- Build: `npm install && npm run build` (Node 18 or later; the tests need its
  built-in `fetch`).
- Test: `npm test` builds, then drives the server over stdio against a mock Clipy
  API, so it needs no API key. CI runs it on Node 18, 20, 22 and 24 for every pull
  request, and builds and smoke-tests the Docker image.
- The server talks to the Clipy API (`https://clipy.online`) with a personal
  API key (`CLIPY_API_KEY`, create one at clipy.online/settings/api-keys).
- Respect the auth boundary: read tools need the `recordings:read` scope; the write
  tools (`record`, the session tools, `replace_transcript`) must require the key's
  `ingest` scope, which the server enforces — a `recordings:read`-only key can never
  create, modify, or delete recordings.
- One tool = one clear job; descriptions are written for the agent reading
  them, not for humans.
