# HERE for Sales — portable edition

A complete TanStack Start + React + Tailwind CSS workspace for sales managers and reps. This edition has no proprietary connector gateway, auth service, database client, or AI gateway.

## Run it

Requirements: Node.js 22+ and npm (Bun also works).

```bash
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite. The default `CONNECTOR_MODE=demo` uses fictional records and exercises every screen without credentials.

```bash
npm test
npm run typecheck
npm run build
npm start
```

## Included experiences

- `/` — manager workspace: Sales Meetings, Client 360, Pipeline & hot leads, Deal health, Slack Signals, HubSpot Marketing engagement, Jira Product requests, Zendesk Support tickets, and Gong Calls.
- `/w/$widgetId` — standalone/pop-out version of every manager widget.
- `/flight-deck` — rep to-dos and notifications generated from engagement, replies, hot leads, and handoffs.
- `/flight-deck/task/$id` — focused to-do with company overview, activity timeline, editable draft, approval-gated send, and sequence detail.
- `/flight-deck/outbound` — one-prospect-at-a-time outbound workflow with outcomes, notes, Salesforce task logging, lead updates, and AD handoff.
- `?role=sdr` and `?role=ad` — Flight Deck role filter until real authentication and authorization are added.

## Design system

The original visual system is preserved:

- `src/styles.css` — Tailwind v4 semantic color tokens, light/dark palettes, typography, radii, and source-brand tones.
- Fraunces for display headings; Geist and Geist Mono for interface and numeric text.
- `src/components/ui/` — shadcn/Radix primitives.
- `src/components/widgets/WidgetFrame.tsx`, `SectionBar.tsx`, and `src/components/flight/parts.tsx` — shared cards, states, source chips, and actions.
- `public/favicons/` — original source icons.

## Connector replacement

Read **CONNECTORS.md** before enabling live data. Each integration is isolated in one server adapter under `src/lib/*.server.ts`. UI, routing, scoring rules, and workflows do not need to change when you replace an adapter.

- Demo mode returns fictional data from `src/lib/connectors/demo-data.server.ts`.
- Live mode uses standard REST APIs and environment variables from `.env.example`.
- Flight Deck persistence is behind the `FlightRepository` interface in `src/lib/flight-db.server.ts`; its demo repository is intentionally in-memory.
- AI calls use an OpenAI-compatible chat-completions endpoint in `src/lib/ai.server.ts`.
- `database/flight-schema.sql` is a portable PostgreSQL schema without vendor-specific grants or row-security policies.

## Important production work

- Add authentication and server-side authorization. The existing role query parameter is not a security boundary.
- Replace the demo Flight repository with persistent storage and enforce tenant/user isolation.
- Replace long-lived access tokens with OAuth token refresh or your platform's managed connector credentials.
- Verify API versions, object permissions, field-level security, and scopes against your accounts.
- Keep email sending approval-gated. `sendDraft` requires `approved: true`; do not bypass it.
- Demo records and demo sent emails are fictional and never leave the app.

## HERE / OpenFin interoperability

`src/lib/fdc3.ts` preserves the HERE Enterprise Browser contract: use HERE-owned channels, register listeners at startup, broadcast organization context only from user clicks, avoid duplicate echoes, and use BroadcastChannel only as browser-local fallback. Pop-out links seed `?client=&name=` locally without broadcasting.
