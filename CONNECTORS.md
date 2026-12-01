# Connector wiring guide

The application is fully usable in demo mode. To connect real systems, set `CONNECTOR_MODE=live`, fill only the variables you need, and restart the server. Missing credentials produce a clear not-connected/error state rather than silently mixing demo and production data.

All secrets are server-only. Never expose them through `VITE_*` variables. The sole public URL variable is `VITE_SALESFORCE_INSTANCE_URL`, used to build record links.

## Connector map

| Adapter | Used by | Live API / operations | Required environment |
|---|---|---|---|
| `src/lib/salesforce.server.ts` | Sales Meetings, Pipeline, Hot leads, Deal health, Client 360, Flight Deck, Outbound | Salesforce REST `GET /services/data/v61.0/query`, `POST /sobjects/Task`, `PATCH /sobjects/Lead/{id}` | `SALESFORCE_INSTANCE_URL`, `SALESFORCE_ACCESS_TOKEN`; public links also use `VITE_SALESFORCE_INSTANCE_URL` |
| `src/lib/hubspot.server.ts` | Marketing engagement, Flight Deck engagement items and activity | HubSpot contact search, account details; email open/click properties | `HUBSPOT_ACCESS_TOKEN`; optional `HUBSPOT_API_BASE_URL` |
| `src/lib/slack.server.ts` | Signals and Client 360 brief | `auth.test`, `assistant.search.context`, `conversations.list`, `conversations.history` | `SLACK_BOT_TOKEN` |
| `src/lib/jira.server.ts` | Product requests and Client 360 brief | `POST /rest/api/3/search/jql`, `GET /rest/api/3/myself` | `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` |
| `src/lib/zendesk.server.ts` | Support tickets and Client 360 | ticket search, `users/show_many`, `users/me` | `ZENDESK_BASE_URL`, `ZENDESK_EMAIL`, `ZENDESK_API_TOKEN` |
| `src/lib/gong.server.ts` | Calls and Client 360 brief | `/v2/calls`, `/v2/calls/extensive`, `/v2/users` | `GONG_ACCESS_TOKEN`, or `GONG_ACCESS_KEY` + `GONG_ACCESS_KEY_SECRET` |
| `src/lib/gmail.server.ts` | Reply to-dos, activity, drafts, approved send | Gmail `users/me/messages`, `users/me/drafts`, `drafts/send`, `messages/send` | `GMAIL_ACCESS_TOKEN` |
| `src/lib/amplemarket.server.ts` | Outbound list and sequence panel | `/lead-lists`, `/lead-lists/{id}`, sequence lookup | `AMPLEMARKET_API_KEY` |
| `src/lib/ai.server.ts` | Client 360 brief and reply drafting | OpenAI-compatible `POST /chat/completions` | `AI_API_KEY`, `AI_MODEL`; optional `AI_BASE_URL` |
| `src/lib/flight-db.server.ts` | To-dos, notifications, done/dismissed state, outbound log | Implement `FlightRepository` using your database connector | `FLIGHT_REPOSITORY=demo` until your repository is wired |

## Salesforce details

The app deliberately keeps SOQL in `src/lib/data.functions.ts` and `src/lib/flight.functions.ts`, close to the rules that use it. `sfQuery`, `sfCreate`, and `sfUpdate` are the only transport functions you need to replace if your target tool has a managed Salesforce connector.

Expected objects and fields include Account, Opportunity, OpportunityContactRole, Lead, Contact, Task, Event, Owner, and Account Owner/Manager. The hot-lead rule uses LeadSource values `Demo Request`, `Website Discovery Call Calendar`, and `Incoming Call`, created in the last 30 days, with a 24-hour first-touch SLA.

For OAuth, obtain the access token on the server and refresh it there. A user access token must never be shipped to the browser. Outcome saves create a completed Task and attempt to set Lead Status to `Working - Contacted`; adjust that value if your org uses a different status.

## HubSpot details

The current paths use HubSpot's dated CRM object API (`/crm/objects/2026-09/...`) and `/account-info/v3/details`. If your managed connector exposes the stable v3 CRM routes instead, change `hsPath` only; the rest of the app consumes the same normalized results.

Required contact properties include name, email, company, job title, lifecycle stage, email opens/clicks, last open/click dates, last email name, and last tracked URL.

## Slack details

Grant only the scopes your workspace approves for search, public/private channel listing, and history. `assistant.search.context` may require specific Slack plan/scope support. If unavailable, replace the search implementation in `getSignals` with your connector's message-search operation while preserving the returned `Signal` shape.

## Jira and Zendesk details

Both adapters use Basic authentication with email + API token. Managed connectors can replace the `Authorization` construction without changing application code. Jira search uses JQL; Zendesk search filters tickets with `status<solved` and then resolves requester names.

## Gong details

Gong commonly uses an access key and secret as Basic credentials. Bearer mode is included for providers that issue one. Recent calls are cached for ten minutes. Call detail requests ask for parties, brief, key points, and highlights.

## Gmail details

Use server-side OAuth with the narrowest scopes that support reading threads, creating/updating drafts, and sending approved drafts. The workflow is:

1. Find prospect replies.
2. Match sender email to a Salesforce Contact or unconverted Lead.
3. Generate a draft and create a Gmail draft.
4. Let the user edit it.
5. Only after the confirmation dialog sets `approved: true`, update and send it.
6. Mark the to-do done and add a Sent notification.

Demo send is simulated in memory; no email is delivered.

## Amplemarket details

Today's list is defined as the most recently created lead list. Change `todaysProspects()` if your workflow names or schedules lists differently. Sequence lookup tries `/sequences/leads?email=...` and then `/sequences?lead_email=...`; normalize your connector's response to `SequenceInfo`.

## AI details

`writeBrief` and `draftReply` contain the prompts and presentation rules. `generateText` is the single transport replacement point. It expects an OpenAI-compatible response at `choices[0].message.content`. If your target tool has a native AI connector, implement `generateText` with it and leave the rest unchanged.

## Flight Deck database details

Implement every method in `FlightRepository` (`src/lib/flight-db.server.ts`). The interface is intentionally small and independent of any ORM. `database/flight-schema.sql` supplies three PostgreSQL tables:

- `flight_items`
- `flight_notifications`
- `flight_outbound_log`

The demo repository resets when the server restarts. Production storage should preserve stable item IDs, ignore duplicate signal IDs, and enforce per-user/per-team access. Add real roles before exposing the app beyond trusted users.

## Build/runtime notes

The project uses standard Vite, TanStack Start, and Nitro with the `node-server` preset. To deploy to a serverless/edge provider, change the Nitro preset in `vite.config.ts` and keep all connector secrets in that provider's server environment. Do not move `.server.ts` imports into browser-only modules.
