<div align="center">

<img src="public/logo.png" alt="Eisoptric" width="112" height="112" />

# MCP Gateway Console

**The web console of MCP Gateway, the gateway between AI agents and their tools.**

Connect MCP servers, choose which tools each agent can see, write the policy that decides every call, approve what needs a person, and read the audit record, from one console.

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Check](https://github.com/eisoptric/MCP-gateway-frontend/actions/workflows/check.yml/badge.svg)](https://github.com/eisoptric/MCP-gateway-frontend/actions/workflows/check.yml)
![Next.js](https://img.shields.io/badge/Next.js-16.4-000000.svg?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg?logo=typescript&logoColor=white)

[Features](#features) · [Quick start](#quick-start) · [Configuration](#configuration) · [Architecture](#architecture) · [Security](#security) · [Development](#development) · [Known limitations](#known-limitations) · [Changelog](CHANGELOG.md) · [中文](README_ZH.md)

</div>

---

> [!NOTE]
> **There is no hosted service any more.** Eisoptric stopped its hosted MCP Gateway (`console.eisoptric.com` and `api.eisoptric.com`) in December 2026. The code stays open under Apache 2.0. Run your own: the API first ([MCP-gateway-backend](https://github.com/eisoptric/MCP-gateway-backend#quick-start)), then this console ([Quick start](#quick-start)).

## What it is

[MCP Gateway](https://eisoptric.com) sits between your AI agents and your MCP servers. Agents connect to one MCP endpoint and sign in with OAuth; the gateway holds the upstream credentials, shows each agent only the tools it is allowed to use, evaluates a policy on every call, holds sensitive calls for human approval, and records each step.

This repository is the console for it: a Next.js app you run next to the API. It holds no data of its own. Every request goes to the API, a FastAPI service in the separate [MCP-gateway-backend](https://github.com/eisoptric/MCP-gateway-backend) repository.

- **Free and open source.** Every feature is on every account. If the project helps you, you can [sponsor the project on GitHub](https://github.com/sponsors/eisoptric).
- **Bilingual.** Every screen is in English and Traditional Chinese (Taiwan).
- **Usable by agents.** Every control has an accessible name, so computer-use agents can drive the console as well as people can ([details](#accessibility-and-computer-use)).

## Features

The sidebar, in order:

| Page | Route | What it does |
|---|---|---|
| ✅ **Approve** | `/approvals` | Tool calls a policy held for approval: agent, tool, arguments, triggered rule, risk, group progress and deadline. Approve or reject. Approval does not mean the tool has run; the execution state is shown separately. |
| 🔁 **Resubmit** | `/approvals/resubmit` | Approved calls waiting for the agent to send them again, with the time left before they expire. |
| 🏠 **Home** | `/overview` | Counts of agents, connected MCP servers, tool calls and pending approvals, tool usage, and recent activity. Refreshes every 10 seconds. |
| 🧩 **Marketplace** | `/tools` | A catalog of remote MCP servers from their publishers, by category. Connect one with the provider's OAuth sign-in in a pop-up window, or by pasting an access token; add any other server by URL. The token stays on the API. |
| 🔗 **Connections** | `/tools/connections` | The MCP servers this organization has connected: status, tools, usage, recent calls. Refresh the tool list, reconnect, replace the token, or remove a server. |
| 🤖 **Agents** | `/agents` | Agents that have connected to MCP Gateway, who registered them, and their tools. **Connect Agents** shows what to paste into an MCP client: the endpoint (`<API origin>/mcp`), HTTP transport, OAuth sign-in, the `eisoptric.mcp` scope and the `X-Eisoptric-Profile` header, plus a ready client config. |
| 🎛️ **Tools & Mapping** | `/tools/mapping` | Tool sets: which tools an agent on the set can discover, and whether each one runs or needs approval by default. Assign sets to agents. |
| 🛡️ **Policy** | `/policies` | Versioned runtime policies with IF / THEN rules on tool arguments (allow, require approval with per-group quorum, deny). Edit on a canvas, a form, or as JSON; generate a draft from a tool set with a template (Read Only, Balanced, Strict) while the model's progress streams in; ask the model to revise it; test a call against it; validate, review what it will allow, then activate. A deny in a policy overrides a set that allows the tool. |
| 📜 **Audit Logs** | `/activity` | The event chain of each call: requested, evaluated, approval, executed. Filter and export to JSON. Authorized members decrypt the stored request and response in the browser. |
| 🪝 **Webhooks** | `/webhooks` | HTTPS endpoints notified on `approval.granted`, `approval.rejected` and `approval.expired`, signed with HMAC-SHA256. Download or rotate the signing secret, send a test, see deliveries and retry them, and set the approval and resubmit windows (1 minute to 7 days). |

The account menu at the bottom of the sidebar:

| Page | Route | What it does |
|---|---|---|
| 👤 **Profile** | `/profile` | Name, photo, email change (a code to each address), password, light or dark theme, sign-in verification (email codes and passkeys), and which events you are emailed about. |
| 👥 **Team** | `/team` | Organization accounts only. Members, titles, and `none` / `read` / `write` permissions for agents, policies, approvals and team; emailed invites; approver groups. |
| 🏢 **Organization** | `/settings` | Organization name and logo, payload encryption (create the organization key, save its recovery key, unlock with it), the MCP hosts your organization approves for custom servers, and the member count. |
| 🌐 **Language** | | English or 繁體中文. Saved to your account. |
| ❤️ **Donate** | | Opens GitHub Sponsors. |

Outside the console: `/login` (password, then an email code, a passkey or an authenticator code), `/register` (a personal account or a team account where you are the admin), `/mfa` (passkey or authenticator setup; organization admins need one of the two), `/connect-passkey` (the passkey step when an agent's sign-in page on the API hands over to the console), `/accept-invite`, `/trust` (vulnerability disclosure; also `/.well-known/security.txt`), `/status` (uptime of the API and database) and `/health`. Old links to `/subscription` show a page about donating; there are no plans.

## Quick start

You need Node.js 22 (the version CI and the Docker image use) and a running API. The defaults in the code still point at `https://api.eisoptric.com`, which is closed, so always set both variables below.

### On your computer

Start the API first: follow the [backend's Quick start](https://github.com/eisoptric/MCP-gateway-backend#quick-start), which serves it on `http://localhost:8000`. Then:

```bash
git clone https://github.com/eisoptric/MCP-gateway-frontend.git
cd MCP-gateway-frontend
npm ci
API_URL=http://localhost:8000 NEXT_PUBLIC_WS_URL=http://localhost:8000 npm run dev
```

Open [http://localhost:3000/register](http://localhost:3000/register) and sign up. The address in the API's `SEED_USER_EMAIL` becomes the platform admin. The code arrives by email, so the API needs its Resend settings.

Or put both variables in `.env.local` (see [`.env.example`](.env.example)). Restart `next dev` after changing `API_URL`: the rewrite is read once, when the config loads.

### On your own server

Both addresses are compiled into the image, so pass them when you build. The [`Dockerfile`](Dockerfile) makes a Next.js standalone server that runs as an unprivileged user on port `3000`:

```bash
docker build -t mcp-gateway-console \
  --build-arg API_URL=https://api.example.com \
  --build-arg NEXT_PUBLIC_WS_URL=https://api.example.com .
docker run -d -p 127.0.0.1:3000:3000 mcp-gateway-console
```

Put it behind a reverse proxy that terminates TLS: the production build tells browsers to use HTTPS only. List the console's origin first in the API's `CORS_ORIGINS`; the API refuses passkeys and changes from an origin that is not there.

[`docker-compose.yml`](docker-compose.yml) builds the same image with the closed hosted API as its address. Change the two `args` in it before you use it.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `API_URL` | `https://api.eisoptric.com` (closed; set your own) | Where `/gateway-api/*` is forwarded. Read when `next.config.ts` loads, so a Docker image has it built in (`--build-arg API_URL=…`). |
| `NEXT_PUBLIC_WS_URL` | `https://api.eisoptric.com` (closed; set your own) | The API's public origin as the browser should see it. Shown as the MCP endpoint on the Agents page, used as the target of the agent passkey hand-off, and allowed in the Content-Security-Policy. Inlined at build time. `NEXT_PUBLIC_API_URL` is read if it is unset. |
| `ORIGIN_AUTH_SECRET` | unset | When set, every request except `/health` must carry this value in the origin header, or it gets `403`. On Cloud Run (`K_SERVICE` set) the console refuses every request until it is set. |
| `ORIGIN_AUTH_HEADER` | `x-eisoptric-origin-auth` | The header that carries the origin secret. |
| `ORIGIN_AUTH_SECRET_PREVIOUS` | unset | Also accepted, so the secret can be rotated without downtime. |
| `CONSOLE_PROXY_SECRET` | unset | Shared with the API. With it, and with `ORIGIN_AUTH_SECRET` behind Cloudflare, the console tells the API each browser's address, so sign-in limits are counted per browser and not for the console as a whole. Required wherever `ORIGIN_AUTH_SECRET` or `K_SERVICE` is set: without it, or without a browser address in `CF-Connecting-IP` ([Origin check](#origin-check)), the console answers every `/gateway-api/*` request with `503`. |
| `DOCKER_BUILD` | unset | `1` builds Next.js's `standalone` output. The Dockerfile sets it. |

`NEXT_PUBLIC_WS_URL` keeps its name from an earlier version, when the console opened WebSockets to the API. It no longer opens any.

[`next.config.ts`](next.config.ts) also sets a 290-second proxy timeout (policy generation waits on the model; it stays just under Cloud Run's 300-second request limit in the deploy workflow), the security headers listed under [Security](#security), and two redirects for old links: `/runs` to `/activity`, and `/agents/:id/runs/:runId` to `/activity?event=:runId`.

## Architecture

```mermaid
flowchart LR
  B["Browser"] -- "pages" --> C["Console<br/><sub>Next.js</sub>"]
  B -- "/gateway-api/*" --> C
  C -- "rewrite" --> A["MCP Gateway API<br/><sub>FastAPI</sub>"]
  G["AI agents<br/><sub>MCP clients</sub>"] -- "MCP over HTTP + OAuth<br/>/mcp" --> A
  A --> U["Upstream MCP servers"]
```

**One origin.** The browser calls only the console's own origin. `src/lib/api.ts` sends every API request to `/gateway-api/<path>`, and a Next.js rewrite forwards it to `API_URL`. `src/proxy.ts` lets through only the API paths the console uses; the OAuth pages, `/mcp` and the platform admin routes answer `404` here. Cookies are therefore first-party and there is no CORS to configure. Policy generation streams server-sent events through the same rewrite. The console opens no WebSocket. Agents never talk to the console; they call the API's `/mcp` endpoint directly.

**Client-rendered pages.** The root layout renders on every request so that each response gets its own CSP nonce (see below). The pages themselves are client components. `src/app/(console)/` holds everything behind sign-in; its layout wraps the pages in an auth gate that sends you to `/login?next=…` without a session, or to `/mfa` when an admin has neither a passkey nor an authenticator yet.

**State.**

- **Server data** goes through TanStack Query. One query (`["console"]`) loads the snapshot most pages share (agents, MCP servers, tool sets, approvals, activity) and refetches every 10 seconds and on window focus. Mutations invalidate it.
- **Client state** is two zustand stores: `auth-store` (the signed-in user and organization, persisted to `localStorage` as `gateway-auth`; the token is not persisted) and `locale-store` (`gateway-locale`).

**Languages.** [`src/lib/i18n/messages/`](src/lib/i18n/messages) holds one file per language (`en.ts`, `zh.ts`). `zh` is typed from `en`, so a missing translation fails the type check. Each language is its own chunk and only the one in use is downloaded; pages render once it has arrived, so no text is drawn from a missing language. `useI18n()` returns `t("section.key", vars)`, which falls back to the key itself. The default is Traditional Chinese. Choosing a language updates `<html lang>` (`zh-Hant` or `en-US`) and, when signed in, saves it to the account (`PATCH /auth/locale`).

**UI.** Tailwind CSS 4 with shadcn components on Radix and Base UI, `next-themes` for the light and dark theme, and React Flow for the policy canvas.

| Path | Contents |
|---|---|
| `src/app/(console)/` | Pages behind sign-in |
| `src/app/{login,register,mfa,connect-passkey,accept-invite,trust,status,health}/` | Public pages (`/status` is the service status page) and the health check |
| `src/components/` | UI by area: `layout`, `policies`, `tools`, `approvals`, `activity`, `account`, `settings`, `ui` |
| `src/lib/` | The API client (`api.ts`, split by area under `api/`), i18n, password hashing (`password.ts`), payload encryption (`payload-crypto.ts`), the policy graph, the MCP catalog |
| `src/hooks/`, `src/stores/` | TanStack Query hooks and zustand stores |
| `src/proxy.ts`, `src/lib/edge.ts` | Origin check, the API path allow-list and per-request CSP |

This version of Next.js renamed Middleware to Proxy, so request handling lives in `src/proxy.ts`. It has breaking changes from earlier versions; [`AGENTS.md`](AGENTS.md) points to the bundled docs in `node_modules/next/dist/docs/`.

## Security

How to report a vulnerability: email security@eisoptric.com ([`/.well-known/security.txt`](public/.well-known/security.txt)).

### Content Security Policy

[`src/proxy.ts`](src/proxy.ts) runs on every request except static files. For a page it generates a random nonce, puts it in the request (`x-nonce`) and sets the `Content-Security-Policy` response header:

- `script-src 'self' 'nonce-…' 'strict-dynamic' 'wasm-unsafe-eval'`: only scripts carrying this response's nonce, and scripts they load. WebAssembly is allowed for Argon2id. Development adds `'unsafe-eval'`.
- `connect-src 'self'` and the API origin from `NEXT_PUBLIC_WS_URL` (plus `localhost` in development).
- `object-src 'none'`, `frame-ancestors 'none'`, `frame-src 'none'`, `base-uri 'self'`, `form-action 'self'` and the same API origin (the passkey step of an agent's sign-in posts there), and `upgrade-insecure-requests` in production.

The root layout calls `connection()` so every page renders per request, which is how Next.js attaches the nonce to its own scripts, and it passes the nonce to the theme script that runs before hydration. `_next/static`, `favicon.ico` and `logo.png` skip the proxy. API requests under `/gateway-api` go through the origin check and the path allow-list, but get no CSP here: the API sets its own headers.

`next.config.ts` adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` that turns off camera, microphone, geolocation, payment, USB and motion sensors, and, in production, `Strict-Transport-Security`. Every page except `/connect-passkey` also sends `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so a page on another origin that opens the console gets no handle to it. `/connect-passkey` is left out because an agent's sign-in passes through it in a window the agent's client may have opened.

When the console opens a provider's sign-in window to connect an MCP server, it cuts that window's link back to the console first, so no page shown there can redirect the console tab. The console learns the result by asking the API once the window closes.

### Origin check

On Cloud Run, or wherever `ORIGIN_AUTH_SECRET` is set, the console answers only requests that came through the front door. The proxy compares a secret header (`ORIGIN_AUTH_SECRET`, compared as SHA-256 digests in constant time) and answers `403` otherwise; `/health` is exempt so a probe can reach it.

Once that check is on, the console reads the browser's address from the `CF-Connecting-IP` header and from nothing else; `X-Forwarded-For` is not read. Cloudflare sets that header on every request. Behind any other reverse proxy, have the proxy set `CF-Connecting-IP` to the client's address and replace whatever the client sent, because a value passed through from the client would let anyone choose the address their sign-in attempts are counted under. When the header is missing or is not an IP address, the console answers every `/gateway-api/*` request with `503`, even with `CONSOLE_PROXY_SECRET` set.

### Sessions

- **Passwords never leave the browser.** [`src/lib/password.ts`](src/lib/password.ts) runs Argon2id over the password, salted by the email, and splits the result with HKDF into a login verifier, which is all the API receives, and a wrap key that stays in the browser.
- **The session is an HttpOnly cookie** (`eisoptric_session`) set by the API. After sign-in the console holds the bearer token in memory only until the cookie is in place, and never writes it to storage.
- **Second factor.** After the password, sign-in asks for an email code, a passkey (WebAuthn) or, for accounts that have one, an authenticator code or backup code. Organization admins must set up a passkey or an authenticator before they reach the console, and an email code alone does not sign them in: after it they confirm with that passkey or authenticator.
- **Step-up.** Changing your email, turning off email codes or removing a passkey asks again for a password, an email code or a passkey when the API requires it. Changing the password asks for the current one.
- A `401` from the API clears the local session and returns to `/login`.

### Payload encryption

Stored audit payloads (tool arguments and upstream responses) are encrypted to the organization's key, which the API cannot open.

- The organization's ML-KEM-1024 key pair is generated in the browser. Its recovery key is shown once to download and is never uploaded.
- Each member's private key is wrapped with the Argon2id-derived wrap key above, and held in memory, not in browser storage, while you use the console. A reload empties that memory; the console then asks for the password again at the moment an encrypted record is opened. The password is not stored either.
- Raw payloads are decrypted in the browser when an authorized member opens an audit event.
- A member's new key must be approved by a team admin who checks its fingerprint, and a member who loses their password can be helped back to the records by another member; the console prompts for both.

## Accessibility and computer use

Every control in the console has an accessible role and name, taken from the same messages as its visible text, so screen readers and computer-use agents (a model driving a browser or the accessibility tree) can find "Approve", "Connect", a policy field or a tool set by name instead of by pixel:

- Inputs, selects and search boxes in the policy builder, groups, token fields and filters have labels. Icon-only buttons have `aria-label`.
- Rows in the Agents and Connections tables are buttons, so they work from the keyboard and report whether they are selected (`aria-pressed`). Toggles such as language and theme report their state the same way.
- Menus report `aria-expanded`, close with Escape, and the mobile sidebar is `inert` while it is closed.
- `<html lang>` follows the chosen language.
- Keyboard focus shows a visible outline on every control (one rule in `globals.css`), and the key approval and access prompts close with Escape, which leaves the request pending.

## Development

```bash
npm run dev     # Next.js dev server on port 3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint (eslint-config-next)
npx tsc --noEmit   # strict type check
```

`npm test` runs the unit tests with Node's own test runner: the proxy's allow-list, the password derivation (with known answers, so a library update cannot silently change it), key fingerprints, the encryption and re-key flows with `fetch` replaced by a table of answers, the policy builder's state, the two languages, and smaller helpers. There are no browser tests.

The [Check workflow](.github/workflows/check.yml) runs on every push to `main` and every pull request: a [gitleaks](https://github.com/gitleaks/gitleaks) secret scan, `npm ci`, an audit of production dependencies, lint, the type check, the tests and a production build. Dependabot updates npm packages, GitHub Actions and the Docker base image weekly.

Every user-visible string goes into both `en.ts` and `zh.ts` in `src/lib/i18n/messages/`; give every new control an accessible name from those messages. `README.md` and `README_ZH.md` change together.

## Deploy

The [deploy workflow](.github/workflows/deploy-cloud-run.yml) is the one Eisoptric's hosted service used. It runs only when you start it (**Actions → Deploy Frontend to Cloud Run → Run workflow**, on `main`); pushing to `main` does not deploy. It builds a `linux/amd64` image, pushes it to Artifact Registry and deploys that digest to Cloud Run on port `3000`, authenticating with Workload Identity Federation. Change `API_URL` at the top of the workflow to your own API first. The repository secrets and variables, and the order to deploy in (API first), are in [`DEPLOY.md`](DEPLOY.md).

## Known limitations

These are known as of [0.1.0](CHANGELOG.md) and not yet fixed. The API's own list is in the [backend README](https://github.com/eisoptric/MCP-gateway-backend#known-limitations).

- A wrong password at a step-up prompt gets a `401` from the API, and the console signs out.
- While an MCP sign-in is in progress, leaving the page or switching tabs in the custom form stops the console from polling. The API still completes the sign-in, and a reload shows the result.
- If the provider's callback carries a state the API does not recognize, the console cannot match it to the sign-in and waits until the 15-minute timeout.
- A member who exported the organization private key keeps that copy after their access is revoked.
- The default API address in the code (`next.config.ts`, `src/lib/ws.ts`, `docker-compose.yml`) is the closed hosted one, and `/trust` and `security.txt` name Eisoptric's contact address.
- There are no browser tests. Passkey sign-in and step-up, the provider's sign-in window, and a sign-in with a real MCP provider have not been run end to end in a browser.
- The console's outside uptime check is a Cloud Monitoring check created from the backend repository ([Uptime checks from Cloud Monitoring](https://github.com/eisoptric/MCP-gateway-backend/blob/main/infra/gcp/README.md#uptime-checks-from-cloud-monitoring)). That Cloudflare's Bot Fight Mode lets Google's probes through is inferred, not seen.

## License

[Apache License 2.0](LICENSE) © 2026 Rick Weng. See [`NOTICE`](NOTICE). Versions released before this change were licensed under FSL-1.1-ALv2.
