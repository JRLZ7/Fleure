# Clinician patient-record interface

This interface uses the same existing API and uploads as the patient phone app.
It has no demo dataset, treatment controls, or protocol editor. Device safety controls
and firmware are unchanged. Secondary connection details and raw events are expandable.

## Launch

```sh
npm ci
npm run dev:clinician
```

Open the Vite URL (normally http://localhost:5173). The default API is
https://fleure-378c.onrender.com, matching `apps/mobile/App.tsx`. Sign in with
a clinician account **from that API's database**. A password for a different
local database will not authenticate to the hosted API. The hosted service can
take about a minute to wake up; the interface allows a 65-second request timeout.

The patient must use **History → Sync** to upload their data. The clinician
then uses **Refresh uploads**. The display is a review of uploads, not a live
BLE connection or live clinical monitor. Only assigned patients are returned by
the API; the frontend does not create accounts or grant assignments.

## Local API or another deployment

In the login form, expand **API connection** and enter the other API's address.
For local development, run `npm run dev:api` in another terminal and use
`http://localhost:3001`. Alternatively, set `VITE_API_URL` in
`apps/clinician/.env.local` before starting Vite. The root can include a trailing
`/api`; it is normalized so paths are not doubled. Do not include credentials,
query parameters, or fragments in the API address.

Deploy the updated API before uploading pressure points. On startup it creates the
additive `session_pressure_samples` table; existing accounts and records are preserved.
Reload the updated mobile app through Metro. No new native dependency is required.

Routes used are:

- `POST /api/login`, `POST /api/logout`
- `GET /api/patients`
- `GET /api/sessions?patient=<assigned patient ID>`
- `GET /api/sessions/<connection ID>/events`
- `GET /api/sessions/<connection ID>/samples`
- Patient upload: `POST /api/sessions/<connection ID>/samples` (batches of up to 100)

An expired/invalid bearer token clears the current patient data and returns to
sign-in. Tokens are held in memory, not saved in browser storage. Switching
patients/connections cancels obsolete reads; a response for the previous selection
cannot replace the displayed records.

## Data interpretation

- A session row is a **Bluetooth connection**. Its start/end timestamps describe
  the connection interval, not the duration of a treatment.
- Treatment runs are grouped by the `run=` field in the phone's event text.
  Idle run 0 is not counted as treatment. Records without run IDs remain visible
  in the event table without fabricating a run.
- Target and configured hold duration come from uploaded event fields. They are
  settings, not measured cuff pressure or verified delivered treatment.
- Completion, stops and faults come from recorded device phases. A connection
  ending alone does not establish completion. Missing final phases are labeled
  **No final outcome**.
- Estimated systolic values are shown only when explicitly uploaded in a
  `bp_high`/`bp_low` warning. Normal estimates are not reconstructed from target settings.
- Event titles describe the same recorded phase/reason fields as the patient app. The raw reason, event ID,
  recorded timestamp, received timestamp, run state and source remain inspectable.
- Date filters use UTC date strings. Displayed timestamps use the browser's timezone.
- Export events CSV downloads the selected connection's raw event data. It is
  **not anonymized** and may contain sensitive information; handle it as patient
  data. Spreadsheet-formula-like text is escaped.

## Pressure graph

The phone saves actual BLE pressure readings locally at most once per second, plus
phase/run changes, then uploads them through History → Sync. Keep the phone
connected and the app open to record. This is uploaded data, not a live monitor.
Older sessions have no pressure trace; readings cannot be recovered retroactively.
If the API is older, existing events upload first and pressure points remain queued
on the phone until the API is updated and Sync is retried.

The graph shows measured points and recorded target settings. Hover or use the
slider to inspect a point; choose a run when a connection contains multiple runs.
Long traces display a subset of original points retaining bucket extrema and
endpoints. The complete uploaded readings remain in the database. No readings are
interpolated or synthesized. Event CSV export still exports events only.

## Checks

```sh
npm run check
npm test
npm run build
```

Clinician tests cover the existing API contract, bearer-token forwarding,
HTTP errors, abort handling, multi-run grouping, incomplete outcomes, exact
uploaded fields, BP warnings and CSV escaping. Existing API authorization tests
continue to cover patient/clinician access isolation.
