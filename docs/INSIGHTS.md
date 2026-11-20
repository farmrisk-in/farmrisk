# FarmRisk Insights (PostHog)

One PostHog project collects events from all four parts of the system. Everything is **off until a key is set**, so nothing changes in dev or CI.

## 1. One-time setup (about 10 minutes)

1. Create a free account at https://eu.posthog.com and make a project. Copy the **Project API key** (starts with `phc_`). It is a public key, safe to put in app config.
2. Add it to every place below. Same key everywhere.

| Where | Variable(s) | Notes |
|---|---|---|
| Vercel (farmrisk web) | `POSTHOG_KEY` | Set for Production and Preview, then **redeploy** (read at build time). `next.config.ts` exposes it to the browser bundle; it is a write-only public key by design, so that is safe. Optional `POSTHOG_HOST` (defaults to the EU cloud). |
| Hugging Face Space `farmrisk-rag` | Secret `POSTHOG_KEY` | Space restarts by itself. |
| Hugging Face Space `farmrisk-models` | Secret `POSTHOG_KEY` | Optional `ANALYTICS_SERVICE_NAME` (default `farmrisk-models`). |
| Mobile app | `EXPO_PUBLIC_POSTHOG_KEY` in `farmrisk-app/eas.json` under `env` (preview and production), and in `.env` for local runs | Must keep the `EXPO_PUBLIC_` prefix: Expo only bundles variables with that prefix into the app. Needs a new EAS build or EAS Update. No native module was added, so an EAS Update is enough. |

3. Deploy the backends first, then the web app, then ship the app.
4. Check **Activity → Live events** in PostHog. You should see `api_request` (servers), `api_call` (web/app), `page_viewed` (web), `screen_viewed` (app).

## 2. What is collected

| Event | Sent by | Key properties |
|---|---|---|
| `api_request` | farmrisk-rag, farmrisk-models, Vercel API routes | `service`, `route`, `method`, `status`, `ok`, `duration_ms`, `request_id`, `client` (web/app), `error_type` |
| `api_call` | Browser and mobile app | `route`, `status`, `ok`, `duration_ms` (what the user really waits), `request_id` |
| `api_rate_limited` | Vercel proxy | `route`, `retry_after_s` |
| `page_viewed` / `screen_viewed` | Web / app | `page` or `screen` |
| `onboarding_completed`, `auth_result`, `guest_continue`, `location_permission`, `location_resolved` | App | outcomes only (`mode`, `success`, `error_code`, permission `status`) |
| `session_state` | Web / app | `signed_in` |

Extra properties on the **rag** `api_request`:
- `endpoint_group` (`what_to_do`, `pest_card`, `overview`, `weather_summary`, `presowing`), `crop`, `language`
- Stage timings: `stage_context_ms`, `stage_irrigation_ms`, `stage_weather_todos_ms`, `stage_pest_card_total_ms`, `stage_rag_ms`, `stage_pest_card_build_ms`, `stage_pest_llm_ms`, `stage_pest_llm_fallback_ms`, `stage_select_ms`, `stage_translation_ms`
- `pest_card_cache` (hit/miss), `translation_cache`, `rag_chunks`, `pest_llm_provider`, `pest_llm_fallback`, `items_count`

**models** `api_request`: `endpoint_group` (`forecast`/`moisture`), `lat_r`/`lon_r` (rounded to 0.1 degree), `crop`.

**Joining a user action across systems:** the browser/app generates `request_id` and sends it as `x-request-id`; Vercel and both backends reuse it. One request_id therefore appears on `api_call` (user's view), Vercel `api_request`, and the HF `api_request`. The gap between them is network plus hosting overhead.

## 3. Privacy rules (do not break these)

- Users are identified by Supabase user id only. **Never** send phone, name, email, request bodies, query strings or exact lat/lng.
- Anonymous server traffic is sent without a person profile.
- `/health`, docs and OPTIONS calls are not recorded (they would eat the free quota).
- **Before launch:** add an analytics line to `privacy-policy.md` and have whoever handles DPDP compliance confirm the wording and whether a consent prompt is needed for guest users. PostHog EU cloud stores data in the EU (there is no India region).

## 4. Dashboards to build in PostHog

Create these under **Dashboards → New dashboard**. Use **SQL insights** (HogQL) for the tables.

**A. API health (per service and route)**
```sql
SELECT properties.service AS service, properties.route AS route,
       count() AS calls,
       round(quantile(0.5)(toFloat(properties.duration_ms))) AS p50_ms,
       round(quantile(0.95)(toFloat(properties.duration_ms))) AS p95_ms,
       round(100 * countIf(properties.ok = false) / count(), 1) AS error_pct
FROM events
WHERE event = 'api_request' AND timestamp > now() - INTERVAL 7 DAY
GROUP BY service, route ORDER BY calls DESC
```

**B. To-do list latency by stage** (what Task 1 needs)
```sql
SELECT toDate(timestamp) AS day, count() AS calls,
       round(avg(toFloat(properties.duration_ms))) AS total_ms,
       round(avg(toFloat(properties.stage_irrigation_ms))) AS irrigation_ms,
       round(avg(toFloat(properties.stage_weather_todos_ms))) AS weather_todos_ms,
       round(avg(toFloat(properties.stage_pest_card_total_ms))) AS pest_card_ms,
       round(avg(toFloat(properties.stage_rag_ms))) AS rag_ms,
       round(avg(toFloat(properties.stage_pest_llm_ms))) AS pest_llm_ms,
       round(avg(toFloat(properties.stage_translation_ms))) AS translation_ms
FROM events
WHERE event = 'api_request' AND properties.endpoint_group = 'what_to_do'
GROUP BY day ORDER BY day DESC
```
Also chart `pest_card_cache` hit rate and `pest_llm_fallback` rate for the same endpoint group.

**C. What users really wait (client view) vs server**
```sql
SELECT properties.route AS route,
       round(quantile(0.95)(toFloat(properties.duration_ms))) AS p95_user_ms
FROM events WHERE event = 'api_call' AND timestamp > now() - INTERVAL 7 DAY
GROUP BY route ORDER BY p95_user_ms DESC
```

**D. Users:** Trends of unique users (DAU/WAU), broken down by `platform`, `language`, `signed_in` (from `session_state`).

**E. Onboarding funnel (app):** Funnels insight with steps `screen_viewed` where `screen` is `/onboarding/welcome` → `/onboarding/language` → `/onboarding/auth` → `/onboarding/location-perm` → `onboarding_completed`. Break down by `language`.

**F. Errors:** Trend of `api_request` where `ok = false`, broken down by `route` and `status`; plus `api_rate_limited`.

## 5. Volume and cost

Free tier is 1M events per month. Each API call produces 2 to 3 events (client, Vercel, backend). Watch **Settings → Billing → Usage**. If you approach ~700k/month, ask for sampling of busy routes (not built yet). Over the limit, events keep arriving only if you add a payment method; otherwise they are dropped.

## 6. Troubleshooting

| Symptom | Check |
|---|---|
| No events from web | Key set at **build** time on Vercel and redeployed? Ad blocker should not matter (same-origin `/ingest`). |
| No events from a Space | Secret named exactly `POSTHOG_KEY`; Space restarted. |
| No events from the app | Key present in `eas.json` env and a new build/update shipped. |
| Backend events have no `client` | Calls bypassed Vercel (direct to HF) or came from an old app version. |
| Latency numbers look too low on HF | A cold Space wakes up before our middleware runs, so cold-start wait shows only in `api_call` (client view). |
