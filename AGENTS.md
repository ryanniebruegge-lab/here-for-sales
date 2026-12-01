# Architecture

- Widgets live in `src/components/widgets/registry.tsx`; each renders in the manager grid at `/` and standalone at `/w/$widgetId`.
- Cross-widget linking goes only through `src/lib/fdc3.ts`. HERE owns channels; never initialize brokers, join channels, or echo incoming context. Broadcast only from user clicks.
- Source data is read in `src/lib/data.functions.ts` and `src/lib/sources.functions.ts` through replaceable `*.server.ts` adapters. Scoring and SLA rules stay pure in `src/lib/rules.ts` and are unit-tested.
- `CONNECTOR_MODE=demo` selects fictional adapter data; `live` selects standard service APIs. Never mix demo records into live responses.
- Client 360 AI brief reuses the source widgets' React Query caches and summarizes them server-side so no source is fetched twice.
- Pop-out links pass `?client=&name=` to seed selection locally without broadcasting.
- Widget favicon filenames live in the registry; leaf routes set their own favicon links.
- Deal health filters the shared pipeline cache by selected account; the global pipeline remains account-independent.
- Flight Deck lives under `/flight-deck`; its rules are pure in `src/lib/flight.ts`, server workflows in `src/lib/flight.functions.ts`, and persistence behind `FlightRepository` in `src/lib/flight-db.server.ts`.
- Role (`sdr`/`ad`) comes from `?role=` only until real authentication and role-based authorization replace it.
- Emails send only through `sendDraft`, which requires `approved: true` from the confirm dialog.
- Keep semantic design tokens in `src/styles.css`; preserve existing brand tones and shared components rather than adding parallel styles.
