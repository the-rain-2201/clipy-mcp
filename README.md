# @clipy/mcp

[![npm version](https://img.shields.io/npm/v/%40clipy%2Fmcp)](https://www.npmjs.com/package/@clipy/mcp)
[![license: MIT](https://img.shields.io/npm/l/%40clipy%2Fmcp)](https://github.com/clipy-recorder/clipy-mcp/blob/main/LICENSE)
[![node >= 18](https://img.shields.io/node/v/%40clipy%2Fmcp)](https://www.npmjs.com/package/@clipy/mcp)

The official screen recording MCP server for [Clipy](https://clipy.online), the AI-native screen recorder.
Record your screen and talk, the way you would show a colleague, and Claude Code, Codex,
Cursor, ChatGPT, Claude or any other AI agent watches it: the transcript, AI summary, key
moments and where you clicked, from the same share link a person watches with no signup.
Your agent can record too.

## Record and watch

**You record, your agent watches.** Record on Mac, Windows, Chrome, the web, iPhone or
Android and talk through what you mean: a bug, a design change, a product review, a
customer workflow. Paste the link into your agent and it reads a timestamped transcript in
about 40 languages, a summary with action items, chapters, key moments with a screenshot of
each, and your clicks. Bug recordings from Chrome also carry console and network logs.

**Your agent records.** The `record` tool and the live session tools let an agent record a
web app headlessly, add markers and chapters as it checks each step, and hand back a Clipy
link as proof of its work.

**Ask your library.** `search_memory` finds the moment across every recording you made and
every video you imported, and returns a link that opens at that point.

## Screen recorder for Claude Code

Two Claude Code plugins put recording and watching one command away:

```text
/plugin marketplace add clipy-recorder/clipy
/plugin install record@clipy
/plugin install watch@clipy
```

- `/record` starts a Clipy screen recording on your Mac or Windows PC. Talk Claude through
  what you want, say stop, and Claude reads the recording (transcript, key moments and a
  screenshot of each) and gets to work.
- `/watch` lets Claude watch a YouTube video, a Loom link or a video file on your machine,
  then answer questions about it with timestamps.

Add this MCP server as well and Claude can read any Clipy link you paste, search your
library and record its own verification runs.

## Quick start

Hosted, nothing to install. Add this URL as a connector in Claude, ChatGPT or any client
that speaks Streamable HTTP, and sign in:

```text
https://clipy.online/api/mcp
```

Or run it locally with `npx`:

```bash
npx @clipy/cli@latest login                              # approve once in the browser
claude mcp add --scope user clipy -- npx -y @clipy/mcp   # Codex, Cursor, Windsurf: see Setup
```

Clipy is free to start: 7-day free trial, no card needed.

## What your agent gets

Hand the link to your agent:

```text
You:    Turn this bug-report recording into a Linear ticket:
        https://clipy.online/video/3kelcef8wo8h

Agent:  get_recording                  status, duration, transcript and summary status
        get_summary                    TL;DR, key points, action items
        get_transcript                 the full timestamped transcript and plaintext
        get_key_moments                timestamps, captions and click coordinates
        list_integration_targets       the Linear teams it can go to
        send_recording_to_integration  the issue, with summary, key moments and errors
```

The full list is under [Tools](#tools). This is a
[Model Context Protocol](https://modelcontextprotocol.io) (MCP) server, so it works in
Claude Code, Codex, Cursor, Windsurf, ChatGPT, Claude and any other MCP client.

The canonical cross-surface operating contract is
**[clipy.online/agents.md](https://clipy.online/agents.md)**. For the exact
connected MCP version and schemas, use the standard `tools/list` request.

The read tools need the `recordings:read` scope, which every key gets by default. The
write tools (`record`, the session tools `start_recording`, `add_marker`, `add_chapter`,
`stop_recording` and `abort_recording`, and `replace_transcript`) also need the key to
carry the `ingest` scope ("Record & upload"), which the server enforces.
`get_edit_transcript` and `edit_recording` need the `recordings:write` scope, as do
`list_integration_targets` and `send_recording_to_integration`. A
`recordings:read`-only key can read every recording you can open but cannot create,
modify, or delete anything.

## Setup

Log in once with the Clipy CLI:

```bash
npx @clipy/cli@latest login
```

It opens your browser; click **Approve** once. The key is saved to
`~/.config/clipy/config.json`, **and this server reads that file** — so there is no key to
copy anywhere, and no secret ends up in your shell history or your MCP config.

Then add the server to your MCP client.

### Claude Code

The `--scope user` flag installs Clipy **globally** for every project. Without it,
`claude mcp add` defaults to `local` scope (the current folder only):

```bash
claude mcp add --scope user clipy -- npx -y @clipy/mcp
```

### Codex

This writes the server to your global `~/.codex/config.toml`, so it's available in every
Codex session:

```bash
codex mcp add clipy -- npx -y @clipy/mcp
```

Or add it to `~/.codex/config.toml` by hand:

```toml
[mcp_servers.clipy]
command = "npx"
args = ["-y", "@clipy/mcp"]
```

### Claude Desktop / Cursor / Windsurf

Edit the matching **user-level** config (`claude_desktop_config.json`, `~/.cursor/mcp.json`,
or the Windsurf MCP config) directly:

```json
{
  "mcpServers": {
    "clipy": {
      "command": "npx",
      "args": ["-y", "@clipy/mcp"]
    }
  }
}
```

Add an `"env": { "CLIPY_API_KEY": "clipy_sk_live_xxx" }` block only if you are not using
`clipy login` on this machine.

### Setting the key explicitly

Use `CLIPY_API_KEY` when there is no `clipy login` to read from — CI, a container — or
when you deliberately want a different key than the logged-in one. An explicit env var
always wins over the config file. Mint keys at
**https://clipy.online/settings/api-keys** (shown only once).

> **Never inline your key into the server's launch command** — e.g.
> `"command": "sh", "args": ["-c", "CLIPY_API_KEY=… npx -y @clipy/mcp"]`. Command-line
> arguments are visible to **every local process** via the process table (`ps`, `/proc`),
> so a key placed there is effectively world-readable on the machine. Put it in the `env`
> block instead. (`claude mcp add --env …` / `codex mcp add --env …` write that `env` block
> for you — they expose the key only in the argv of that single setup command, never in the
> long-running server's.)

## Hosted connector

You can also connect without installing anything. Clipy runs this server at
`https://clipy.online/api/mcp` (Streamable HTTP).

- Connector UIs such as Claude and ChatGPT sign in with OAuth. Discovery starts at
  `https://clipy.online/.well-known/oauth-protected-resource`.
- Other clients send `Authorization: Bearer <Clipy API key>`.
- A key with only the `recordings:read` scope sees only the read tools.

## For MCP directories and reviewers

Clipy keeps a demo account with three sample recordings: a bug walkthrough, UI feedback
and a product demo. Directories can get a read-only test key by emailing
support@clipy.online.

## Tools

| Tool | What it does |
| --- | --- |
| `search_memory` | **Search the whole Clipy memory at once** — every screen recording the user made *and* every video they imported — returning the matching moments with timestamps and a URL that opens at that point. Matching is semantic as well as literal, so "login flow" finds a moment where someone said "the authentication screen". Reach for this first when the user refers to something they showed, recorded, or watched; the per-library tools below each see only half the picture. Each hit carries `kind` (`recording` or `context`) to tell you which tool to read next, a `resolution` saying whether its timestamp is an exact moment or a ~50s span, and a `semantic.status` to check before treating an empty result as "nothing recorded". |
| `search_recordings` | Search the recordings you can open by keyword (title + description). Optional `scope` (`mine`, `team`, `shared`, `all`) and `workspace`. |
| `list_recordings` | List the most recent recordings you can open, with each one's maker and workspace. Optional `scope` and `workspace`. |
| `get_recording` | Metadata for one recording (status, duration, transcript/summary status). |
| `get_transcript` | The full timestamped transcript + plaintext. |
| `get_summary` | The AI summary: TL;DR, key points, action items. |
| `get_edit_transcript` | The recording as an **editable transcript** (needs the `recordings:write` scope, since it includes the text of cut words): every word with its index, start/end in ms on the original timeline, a `filler` flag (um, uh, er, hmm) and `removed` on words the current version already cuts, plus the `revision` to pass to `edit_recording`. Paged by `fromWord`/`limit`. |
| `edit_recording` | **Edit the video by its transcript** (needs the `recordings:write` scope): cut word ranges or ms ranges, remove every filler word, bring cuts back, or turn on click auto zoom (`autoZoom`, Mac and Windows recordings). Clipy keeps the original, so a cut can be brought back until the owner deletes the original; the share link stays the same and switches to the new version when the render finishes. Supports `dryRun` and `expectedRevision`. |
| `get_browser_diagnostics` | Privacy-redacted visited routes, console warnings/errors, page exceptions, and failed fetch/XHR metadata. The evidence is explicitly labelled page-reported; headers, bodies, cookies, tokens, typed values, and raw query values are never captured. |
| `get_interactions` | Bounded pages of prepared routes, pointer samples, semantic clicks, derived drags, scroll bursts, pointer dwells, coarse typing (never values or exact key counts), and highlights. Filter by `fromMs`/`toMs`/`types`, set `limit` (1–250, default 100), and follow `pagination.nextCursor` with unchanged filters. Reports source coverage and preparation state; dwell is not proof of attention and coordinates belong to the capture viewport, not transformed playback frames. |
| `wait_for_artifacts` | Poll until a recording's transcript/summary finish processing. |
| `download_recording` | Download the MP4 locally so you can clip it or extract frames yourself (e.g. with ffmpeg). |
| `get_key_moments` | Key moments: timestamps, captions, and click coordinates. |
| `get_agent_context` | The full agent-context bundle (summary + interaction timeline + key moments + transcript + available browser diagnostics) as markdown. |
| `record` | **Record a web app headlessly** and upload it as a Clipy recording; returns its share + agent-context URLs. Accepts a `type` (recording kind), `viewports` (sweep several screen sizes into one video), `storageState` / `userDataDir`+`profileDirectory` / `initScript` (record behind a login), and timestamped `notes` that become the (silent) recording's transcript. Needs Playwright in this server's environment and an `ingest`-scoped key (see below). |
| `start_recording` | **Start a recording session** that keeps recording while you work (drive the page with your own browser tools, run commands, …). Accepts `type`, `storageState` / `userDataDir`+`profileDirectory` / `initScript`, and `exposeCdp` (get a CDP endpoint + in-page `window.__clipyMark`/`window.__clipyChapter` bridge to drive the recorded page). Auto-stops + uploads at `maxSeconds` (default 600) so it can never run away. |
| `add_marker` | Drop a narration marker into the active session (live clock, or backdate with `atSeconds`) — markers become the recording's transcript chapters. Can carry evidence in one of two provenances: **clipy-verified** (`assertSelector` / `assertText` / `assertUrl`) where Clipy checks the page itself, or **driver-attested** (`observed` + `verdict`) where you report what your own tooling saw. Clipy-verified outcomes render with a verdict glyph (✓ pass, ✗ failure that can abort via `failMode`, ⚠ unverified — never a silent pass); driver-attested ones render with a weaker-looking **hedge glyph** (`≈`) so the two are never mistaken at a glance, and they are tallied in separate segments. Navigations + console errors are added automatically as `[auto]` marks. |
| `add_chapter` | Drop a `=== CHAPTER: <label> ===` boundary into the active session — split a recording into named sections (ideal for before/after demos). |
| `stop_recording` | Finish the session: close the browser, upload, return the share + agent-context URLs. |
| `abort_recording` | Discard the active session; nothing is uploaded. |
| `list_context_documents` | List the user's **context documents** — YouTube videos and local video files they imported with `clipy context import`, so agents can read them. A separate library from their own screen recordings. |
| `get_context_document` | One context document's metadata: source, duration, tags, the server's classification (video type, whether visual evidence is needed, planned moments), and which transcript/frames exist. Not the transcript itself. |
| `read_context_document` | Read a context document as compiled markdown — header, metadata, then the timestamped transcript with frame captions interleaved. Takes `startMs`/`endMs` so you can walk a two-hour video section by section instead of flooding your context. |
| `update_recording` | Rename a recording or edit its description (needs `recordings:write`). |
| `organize_recording` | File into a folder and add or remove tags (needs `recordings:write`). |
| `set_recording_privacy` | Switch the share link between public, restricted and private. Never invites or emails anyone (needs `recordings:write`). |
| `list_folders` / `create_folder` | Folders with ids; create is idempotent by name. |
| `list_comments` | The comment thread: timestamped comments, replies, resolved state. Author names only (needs `comments:read`). |
| `add_comment` | Comment at a moment or reply, as the key's owner. Everyone in the thread is notified (needs `comments:write`). |
| `get_analytics` | Views, unique viewers, completion and who watched (needs `analytics:read`). Free accounts get the totals only. |
| `list_integrations` | Which work tools the user connected to Clipy: Jira, Confluence, Linear, monday.com, Asana, ClickUp, Notion. Only the user can connect one, at `/settings/integrations`. |
| `list_integration_targets` | Where a recording can go in one connected tool: Jira projects with their issue types, Confluence spaces, Linear teams, monday.com boards, Asana projects, ClickUp lists, Notion pages and databases (needs `recordings:write`). |
| `send_recording_to_integration` | **Turn a recording into an issue, task or page** in a connected tool, with the summary, requested changes, key moments with timestamp links, captured errors and the agent-context link. Created as the recording's owner, so confirm the destination and title with the user first. Retry with the returned `requestKey` and Clipy hands back the item it already made instead of a duplicate (needs `recordings:write`). |
| `upload_video` | Upload a WebM, MP4 or QuickTime `.mov` from this machine and get its share and agent-context links (needs `ingest`). |
| `delete_recording` | **Permanently** delete a recording. `confirm` must repeat the id (needs `recordings:delete`, from `clipy login --allow-delete`). |
| `replace_transcript` | **Replace a recording's transcript** with text you author (needs the `ingest` scope). Call `get_transcript` first and pass its `revision`; stale replacements are rejected instead of overwriting a concurrent edit. The summary regenerates automatically. Marked as agent-edited, never passed off as speech-to-text. |

Read tools accept a recording's **public id** (the slug in its share URL) or the full
`https://clipy.online/video/<id>` URL.

> **Who records what.** These MCP tools record the browser (a headless Chromium page Clipy owns).
> The Clipy CLI records Mac and Windows windows and displays through the Clipy desktop app
> (`--source mac-screen`, which also covers the iOS Simulator on a Mac) and Linux screens
> (`--source screen`, including a private virtual display), and the Clipy Mac and Windows apps
> record everything else, including the real logged-in browser.

### Using `record`

`record` opens a URL in a headless Chromium (works in CI / cloud sandboxes, no display),
records for a few seconds, and streams it into Clipy — then returns the id so you can call
`wait_for_artifacts` and `get_agent_context` to read it back. It needs:

1. **Playwright** in the environment running this MCP server:
   ```bash
   npm install -g playwright && npx playwright install chromium
   ```
2. An API key with the **"Record & upload" (ingest)** permission — choose it when you mint
   the key at [clipy.online/settings/api-keys](https://clipy.online/settings/api-keys).

Parameters: `url` (required, http/https), `durationSeconds` (default 15, max 300, applied
per viewport pass), `name`, `description`, `type` (recording kind — `bug_report`,
`feature_request`, `product_demo`, `walkthrough_tutorial`, `feedback_review`,
`discussion_talk`, `other`, plus aliases), `viewports` (e.g. `mobile,desktop` or
`390x844,1440x900` — recorded sequentially into one video, frame sized to the largest,
each pass slow-scrolled and auto-chaptered), `storageState` / `initScript` (paths, never
logged), `notes`, and `width`/`height` (default 1280×720, ignored when `viewports` is set).

**Recording behind a login.** `storageState` seeds exactly what its JSON contains (cookies +
localStorage) but can't reproduce a whole browser identity (IndexedDB, service workers, some
cross-origin auth). For a full identity, pass `userDataDir` — Chrome's **user-data root**
(macOS: `~/Library/Application Support/Google/Chrome`) — in one of two modes:

- **Copy a named profile (recommended).** Add `profileDirectory` (`"Profile 1"`, `"Default"`, …
  — the exact folder from `chrome://version` → *Profile Path*). Clipy **copies** that profile
  into a temporary root and records the copy, so your real profile is never opened or modified
  and the copy is deleted after upload. The tool result discloses the copy (profile name, bytes,
  and a warning if Chrome was running while it was copied).

  > ⚠️ **macOS: cookie logins may not survive the copy.** Chrome encrypts cookies with the
  > *Chrome Safe Storage* Keychain key; the recorder's bundled Chromium looks for *Chromium Safe
  > Storage*. So on macOS a copied profile can produce a browser that **looks like your identity
  > but is silently logged out** wherever the session is cookie-based — `localStorage`/
  > `Preferences`-based sessions still work. This is a pre-existing Playwright-vs-Chrome
  > constraint, not something the copy introduces, and the copy disclosure repeats it. **If the
  > recording lands logged out, that's why.** Record the real browser with the CLI's
  > `clipy record --source screen`, or drive your own browser and attach evidence via
  > `add_marker`'s `observed`/`verdict`.
- **Open the `Default` profile directly.** Omit `profileDirectory`. Clipy opens the root's
  `Default` profile **and writes to it**, so it's refused while a live Chrome holds it locked —
  quit Chrome first. When the dir looks like a real Chrome root, the result carries a
  `userDataDirWarning` saying so and pointing you at `profileDirectory` (ephemeral copy) or the
  CLI's `--source screen` instead. Prefer those unless you specifically want in-place use.

> Playwright **strips** Chromium's `--profile-directory` (it always loads `Default` from whatever
> dir it's given), so copying is the only way to record a named profile. Pointing `userDataDir`
> at a profile subdir (`.../Chrome/Default`) is **refused** — launching from there would silently
> record a blank, logged-out profile.

`storageState` and `userDataDir` are mutually exclusive; `profileDirectory` requires `userDataDir`.

### Check the camera before you work

`record` and `start_recording` both return a `source` object describing **what is actually
being recorded**, resolved fresh at start time — the post-redirect `url`, the page `title`,
and the recording `viewport`:

```json
"source": {
  "kind": "headless_browser",
  "title": "Orders — Admin",
  "url": "https://app.example.com/orders",
  "viewport": { "width": 1280, "height": 720 }
}
```

Compare it against the surface your driver is acting on **before** doing minutes of work.
This exists because driver-attested evidence proves what the *driver* observed and nothing
ties it to what the *camera* saw — it's entirely possible to produce truthful marks over
footage of the wrong thing. **Clipy will never focus or foreground a window or tab for you**;
pointing the driver and the camera at the same surface is the caller's job.

`kind` is always `headless_browser` here: these tools record a headless page Clipy owns.
Real application windows and displays are recorded by the Clipy CLI
(`clipy record --source mac-screen --window "<app>"` on a Mac, `--source screen` on Linux),
so no window id or window title is reported here. An empty or invented one would be exactly the kind of false confidence this
field exists to prevent.

### Evidence on a marker: two provenances

`add_marker` can carry evidence in exactly one of two provenances — they are tallied and rendered
separately, never pooled:

| Provenance | How | What it means |
| --- | --- | --- |
| **clipy-verified** | `assertSelector` / `assertText` / `assertUrl` | Clipy checked the recorded page itself. Strongest evidence. Renders `[assert ✓ verified-by-clipy; …]`, or `[ASSERT ✗ verified-by-clipy; …]`, or `[ASSERT ⚠ clipy could not evaluate — …]` when it couldn't check. |
| **driver-attested** | `observed` + `verdict` (both required) | *You* report what your own tooling saw. Clipy vouches only that you **said** it — not that it verified it — which is falsifiable against the recorded frames. Renders with a **hedge glyph** rather than a verdict glyph: `[≈ ASSERT driver-attested; observed=…]`, or `[≈ FAILED driver-attested; observed=…]`. |

Use **driver-attested** when your agent drives its own browser/tooling while Clipy records (e.g.
`--source screen` on the CLI) or when there's no Clipy-owned page to assert against. It's
weaker than clipy-verified but far stronger than plain prose. The transcript's leading
`[verification]` note segments the two, e.g.
`[verification] 3 clipy-verified: 2 passed, 1 failed · 2 driver-attested: 2 passed, 0 failed`.

### Driving the recorded page over CDP (`start_recording` + `exposeCdp: true`)

Pass `exposeCdp: true` to `start_recording` and the recording browser opens a Chrome
DevTools Protocol endpoint; the result returns `cdpHttpUrl` + `cdpUrl`. Connect your own
Playwright and drive the page while Clipy records it:

```js
const { chromium } = require("playwright");
const browser = await chromium.connectOverCDP(cdpHttpUrl);
const page = browser.contexts()[0].pages()[0]; // the page being recorded
await page.goto("http://localhost:3000/settings");
await browser.close();                          // detaches; the recording keeps going
```

It's **off by default** — while it's open, any local process can attach to that browser.
`CLIPY_DISABLE_CDP=1` is a hard kill switch that forces it off. Gotchas: the recorded page
is `contexts()[0].pages()[0]` (a new context you open won't be captured); `page.viewportSize()`
reads `null` over a CDP attach; and to change the viewport use `newCDPSession` +
`Emulation.setDeviceMetricsOverride`, not `setViewportSize`.

**In-page bridge (zero extra tool calls).** When `exposeCdp` is on, the recorded page also
exposes `window.__clipyMark(text, opts?)` and `window.__clipyChapter(label)`, so your CDP
driver can drop asserted marks/chapters from inside the page:

```js
await page.evaluate(() =>
  window.__clipyMark("saved the form", { assertSelector: ".toast", assertText: "Saved" }),
);
await page.evaluate(() => window.__clipyChapter("AFTER — fix applied"));
```

`opts` mirrors `add_marker` (`assertSelector` / `assertText` / `assertUrl` / `failMode`);
`assertText` requires `assertSelector` (the call rejects otherwise), and a failed assert with
`failMode: "abort"` discards the session — same annotations and tally as the tools.

## Config

| Env var | Required | Default | Notes |
| --- | --- | --- | --- |
| `CLIPY_API_KEY` | no | `apiKey` from `~/.config/clipy/config.json` | Your personal key from `/settings/api-keys`. Set it only when `clipy login` has not run on this machine; when set it overrides the config file. |
| `CLIPY_API_URL` | no | `https://clipy.online` | Override for self-hosted/staging. |

## Privacy

Your key reads the recordings you can open in Clipy: your own, your team library and
Spaces, and recordings shared with you, with the same permissions as the app. Revoke it any time at
`/settings/api-keys`. The server runs locally on your machine; your key is never sent
anywhere except to the Clipy API over HTTPS.

## Source

Developed in the Clipy monorepo. A public mirror for browsing the source and filing
issues lives at **[github.com/clipy-recorder/clipy-mcp](https://github.com/clipy-recorder/clipy-mcp)**
(MIT), kept in sync with each npm release.
