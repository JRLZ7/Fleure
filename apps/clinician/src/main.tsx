import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ApiError, DEFAULT_API, apiBase, apiErrorMessage, createApi } from "./api";
import {
  connectionDuration,
  eventCsv,
  eventText,
  fields,
  minutes,
  ordered,
  runsFromEvents,
} from "./records";
import type { Patient, Connection, RecordedEvent } from "./records";
import "./style.css";
type Login = { token: string; user: { name: string; role: string } };
function stamp(value: string | null) {
  return value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "medium",
      })
    : "Not uploaded";
}
function App() {
  const [base, setBase] = useState(
      () => import.meta.env.VITE_API_URL || DEFAULT_API,
    ),
    [email, setEmail] = useState("clinician@fleure.local"),
    [password, setPassword] = useState("");
  const [auth, setAuth] = useState<{ token: string; name: string } | null>(
      null,
    ),
    [patients, setPatients] = useState<Patient[]>([]),
    [patientId, setPatientId] = useState(""),
    [search, setSearch] = useState("");
  const [connections, setConnections] = useState<Connection[]>([]),
    [sessionId, setSessionId] = useState(""),
    [events, setEvents] = useState<RecordedEvent[] | null>(null),
    [date, setDate] = useState(""),
    [kind, setKind] = useState("");
  const [busy, setBusy] = useState(false),
    [loadingList, setLoadingList] = useState(false),
    [loadingEvents, setLoadingEvents] = useState(false),
    [error, setError] = useState(""),
    [received, setReceived] = useState(""),
    [revision, setRevision] = useState(0);
  const epoch = useRef(0);
  const effectiveBase = (() => {
    try {
      return apiBase(base);
    } catch {
      return DEFAULT_API;
    }
  })();
  const api = useMemo(
    () => createApi(effectiveBase, auth?.token),
    [effectiveBase, auth?.token],
  );
  function clear() {
    ++epoch.current;
    setAuth(null);
    setPatients([]);
    setPatientId("");
    setConnections([]);
    setSessionId("");
    setEvents(null);
    setPassword("");
    setDate("");
    setKind("");
    setSearch("");
    setReceived("");
    setLoadingList(false);
    setLoadingEvents(false);
  }
  function handleError(e: unknown, authenticated = auth !== null) {
    if (authenticated && e instanceof ApiError && e.status === 401) {
      clear();
    }
    setError(apiErrorMessage(e, authenticated));
  }
  useEffect(() => {
    if (!auth || !patientId) return;
    const controller = new AbortController();
    const current = epoch.current;
    setLoadingList(true);
    setError("");
    setConnections([]);
    setSessionId("");
    setEvents(null);
    setLoadingEvents(false);
    void api<Connection[]>(
      `/sessions?patient=${encodeURIComponent(patientId)}`,
      { signal: controller.signal },
    )
      .then((rows) => {
        if (controller.signal.aborted || current !== epoch.current) return;
        setConnections(
          [...rows].sort((a, b) => b.started.localeCompare(a.started)),
        );
        setSessionId(rows[0]?.id || "");
        setReceived(new Date().toISOString());
      })
      .catch((e) => {
        if (!controller.signal.aborted && current === epoch.current)
          handleError(e);
      })
      .finally(() => {
        if (!controller.signal.aborted && current === epoch.current)
          setLoadingList(false);
      });
    return () => controller.abort();
  }, [auth, patientId, revision, api]);
  useEffect(() => {
    if (!auth || !sessionId) return;
    const controller = new AbortController(),
      current = epoch.current;
    setEvents(null);
    setError("");
    setLoadingEvents(true);
    void api<RecordedEvent[]>(
      `/sessions/${encodeURIComponent(sessionId)}/events`,
      { signal: controller.signal },
    )
      .then((rows) => {
        if (!controller.signal.aborted && current === epoch.current)
          setEvents(ordered(rows));
      })
      .catch((e) => {
        if (!controller.signal.aborted && current === epoch.current)
          handleError(e);
      })
      .finally(() => {
        if (!controller.signal.aborted && current === epoch.current)
          setLoadingEvents(false);
      });
    return () => controller.abort();
  }, [auth, sessionId, revision, api]);
  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const current = epoch.current;
    try {
      const client = createApi(apiBase(base)),
        result = await client<Login>("/login", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        });
      if (result.user.role !== "clinician") {
        await createApi(base, result.token)("/logout", { method: "POST" });
        throw new Error(
          "Use a clinician account. The patient account belongs in the phone app.",
        );
      }
      const rows = await createApi(base, result.token)<Patient[]>("/patients");
      if (current !== epoch.current) return;
      setAuth({ token: result.token, name: result.user.name });
      setPatients(rows);
      setPatientId(rows[0]?.id || "");
      setPassword("");
    } catch (e) {
      if (current === epoch.current) handleError(e, false);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    if (!auth) return;
    setBusy(true);
    setError("");
    const current = epoch.current;
    try {
      const rows = await api<Patient[]>("/patients");
      if (current !== epoch.current) return;
      setPatients(rows);
      setPatientId((id) =>
        rows.some((p) => p.id === id) ? id : rows[0]?.id || "",
      );
      setRevision((n) => n + 1);
    } catch (e) {
      if (current === epoch.current) handleError(e);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    const client = api;
    clear();
    try {
      await client("/logout", { method: "POST" });
    } catch {
    } finally {
      setBusy(false);
    }
  }
  const patient = patients.find((p) => p.id === patientId),
    session = connections.find((s) => s.id === sessionId),
    runs = events ? runsFromEvents(events) : [];
  const filtered = connections.filter(
    (s) =>
      (!date || s.started.slice(0, 10) === date) && (!kind || s.mode === kind),
  );
  const selectedVisible = filtered.some((s) => s.id === sessionId);
  function csv() {
    if (!events) return;
    const url = URL.createObjectURL(
      new Blob([eventCsv(events)], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "fleure-session-events.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span>f</span>fleure <small>CLINICIAN</small>
        </a>
        <div className="account">
          <span className="endpoint" title={base}>
            {new URL(effectiveBase).hostname}
          </span>
          {auth && (
            <>
              <span>{auth.name}</span>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void logout()}
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </header>
      {!auth ? (
        <main className="login-page">
          <section>
            <span className="eyebrow">PATIENT SESSION RECORDS</span>
            <h1>
              Review what the device
              <br />
              actually reported.
            </h1>
            <p>
              Assigned patients, uploaded treatment events, and recorded
              settings—in one place.
            </p>
            <div className="data-note">
              Uses the same API as the patient app. Records appear after the
              patient uploads them from History.
            </div>
          </section>
          <form className="card login-form" onSubmit={(e) => void login(e)}>
            <h2>Clinician sign in</h2>
            <label>
              Email
              <input
                required
                autoComplete="username"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                required
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <details>
              <summary>API connection</summary>
              <label>
                API address
                <input
                  required
                  type="url"
                  value={base}
                  onChange={(e) => {
                    setBase(e.target.value);
                    setError("");
                  }}
                />
              </label>
              <p className="muted">
                The default is the hosted API used by the phone. Use
                http://localhost:3001 only for a local database.
              </p>
            </details>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Connecting · the server may take a minute to wake"
                : "Sign in"}
            </button>
            <p className="muted">
              Research prototype · uploaded observations, not a live treatment
              monitor.
            </p>
          </form>
        </main>
      ) : (
        <div className="workspace">
          <aside className="patients">
            <div className="aside-heading">
              <h2>Patients</h2>
              <span>{patients.length}</span>
            </div>
            <input
              aria-label="Search assigned patients"
              placeholder="Search patients…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="patient-list">
              {patients
                .filter((p) =>
                  `${p.name} ${p.email}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((p) => (
                  <button
                    key={p.id}
                    className={patientId === p.id ? "selected" : ""}
                    onClick={() => {
                      setPatientId(p.id);
                      setDate("");
                      setKind("");
                    }}
                  >
                    <b>{p.name}</b>
                    <span>{p.email}</span>
                  </button>
                ))}
              {!patients.length && (
                <p className="muted">No patients assigned to this account.</p>
              )}
              {patients.length > 0 &&
                !patients.some((p) =>
                  `${p.name} ${p.email}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                ) && <p className="muted">No matches.</p>}
            </div>
          </aside>
          <main className="records">
            <div className="page-heading">
              <div>
                <span className="eyebrow">UPLOADED PATIENT DATA</span>
                <h1>{patient?.name || "Patient records"}</h1>
                <p>
                  {patient?.email ||
                    "Choose an assigned patient to review their records."}
                </p>
              </div>
              <div className="refresh">
                <button
                  className="secondary"
                  disabled={busy || loadingList || loadingEvents}
                  onClick={() => void refresh()}
                >
                  Refresh uploads
                </button>
                <span>
                  {received
                    ? `Retrieved ${new Date(received).toLocaleTimeString()}`
                    : "No records retrieved"}
                </span>
              </div>
            </div>
            <p className="scope-note">
              Each record is a Bluetooth connection and may contain several
              treatment runs. An ended connection does not confirm a completed
              treatment.
            </p>
            {error && (
              <div className="error-banner" role="alert">
                {error}
              </div>
            )}
            <div className="record-grid">
              <section className="card connection-panel">
                <div className="section-title">
                  <h2>Connections</h2>
                  <span>{connections.length}</span>
                </div>
                <div className="filters">
                  <label>
                    Date · UTC
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Source
                    <select
                      value={kind}
                      onChange={(e) => setKind(e.target.value)}
                    >
                      <option value="">All sources</option>
                      <option value="hardware">Hardware</option>
                      <option value="simulator">Legacy simulator</option>
                    </select>
                  </label>
                  {(date || kind) && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setDate("");
                        setKind("");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
                <div className="connection-list">
                  {loadingList ? (
                    <p role="status" className="empty">
                      Loading uploaded connections…
                    </p>
                  ) : filtered.length ? (
                    filtered.map((s) => (
                      <button
                        key={s.id}
                        className={sessionId === s.id ? "selected" : ""}
                        onClick={() => setSessionId(s.id)}
                      >
                        <div>
                          <b>
                            {new Date(s.started).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </b>
                          <span
                            className={`tag ${s.mode === "hardware" ? "" : "legacy"}`}
                          >
                            {s.mode === "hardware" ? "Hardware" : "Simulator"}
                          </span>
                        </div>
                        <span>
                          {new Date(s.started).toLocaleTimeString(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        <small>
                          {s.ended ? "Connection closed" : "No end uploaded"} ·{" "}
                          {connectionDuration(s)}
                        </small>
                      </button>
                    ))
                  ) : (
                    <p className="empty">
                      {connections.length
                        ? "No connections match the filters."
                        : "No uploaded connections. Ask the patient to Sync now in the phone app."}
                    </p>
                  )}
                </div>
              </section>
              <section className="card detail-panel">
                {!session || !selectedVisible ? (
                  <div className="empty">
                    <h2>Select a connection</h2>
                    <p>
                      Choose a record to view its treatment runs and uploaded
                      events.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="detail-heading">
                      <div>
                        <span className="eyebrow">CONNECTION RECORD</span>
                        <h2>{stamp(session.started)}</h2>
                      </div>
                      <button
                        className="secondary"
                        disabled={!events?.length || loadingEvents}
                        onClick={csv}
                      >
                        Export events CSV
                      </button>
                    </div>
                    <dl className="connection-meta">
                      <div>
                        <dt>Device</dt>
                        <dd>{session.device}</dd>
                      </div>
                      <div>
                        <dt>Connection ended</dt>
                        <dd>{stamp(session.ended)}</dd>
                      </div>
                      <div>
                        <dt>Connection interval</dt>
                        <dd>{connectionDuration(session)}</dd>
                      </div>
                      <div>
                        <dt>Latest event received</dt>
                        <dd>{stamp(session.lastReceived)}</dd>
                      </div>
                    </dl>
                    {session.mode === "simulator" && (
                      <p className="warning-note">
                        Legacy simulator record. These events do not describe
                        physical device operation.
                      </p>
                    )}
                    {loadingEvents ? (
                      <p className="empty" role="status">
                        Loading session data…
                      </p>
                    ) : events === null ? (
                      <div className="empty">
                        Unable to load events. Use Refresh uploads to retry.
                      </div>
                    ) : (
                      <>
                        <div className="section-title">
                          <h3>Treatment runs</h3>
                          <span>{runs.length} with recorded run IDs</span>
                        </div>
                        {runs.length ? (
                          <div className="table-scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>Run</th>
                                  <th>Reported outcome</th>
                                  <th>Target</th>
                                  <th>Configured hold</th>
                                  <th>Reported hold start</th>
                                </tr>
                              </thead>
                              <tbody>
                                {runs.map((run) => (
                                  <React.Fragment key={run.id}>
                                    <tr>
                                      <td>{run.id}</td>
                                      <td>
                                        <span
                                          className={`outcome ${run.outcome.toLowerCase().replaceAll(" ", "-")}`}
                                        >
                                          {run.outcome}
                                        </span>
                                      </td>
                                      <td>
                                        {run.target === null
                                          ? "—"
                                          : `${run.target} mmHg`}
                                      </td>
                                      <td>{minutes(run.configuredSeconds)}</td>
                                      <td>{stamp(run.holdStarted)}</td>
                                    </tr>
                                    {run.warnings.length > 0 && (
                                      <tr className="run-warning">
                                        <td colSpan={5}>
                                          {run.warnings.map((e) => (
                                            <div key={e.id}>
                                              {eventText(e).title}
                                              {eventText(e).detail
                                                ? ` · ${eventText(e).detail}`
                                                : ""}
                                            </div>
                                          ))}
                                          {run.systolic !== null && (
                                            <span>
                                              Recorded estimated systolic:{" "}
                                              {run.systolic} mmHg
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="empty compact">
                            No run IDs were uploaded. Review the original events
                            below.
                          </p>
                        )}
                        <div className="section-title event-heading">
                          <h3>Event data</h3>
                          <span>{events.length} uploaded events</span>
                        </div>
                        {events.length ? (
                          <div className="table-scroll">
                            <table className="events-table">
                              <thead>
                                <tr>
                                  <th>Recorded by phone</th>
                                  <th>Event / reason</th>
                                  <th>Data points</th>
                                  <th>Run state / source</th>
                                </tr>
                              </thead>
                              <tbody>
                                {events.map((e) => {
                                  const description = eventText(e),
                                    f = fields(e.reason);
                                  return (
                                    <tr key={e.id}>
                                      <td>
                                        <time>{stamp(e.recorded)}</time>
                                        <small>
                                          Received {stamp(e.received)}
                                        </small>
                                      </td>
                                      <td>
                                        <b
                                          className={
                                            description.tone === "danger"
                                              ? "danger"
                                              : ""
                                          }
                                        >
                                          {description.title}
                                        </b>
                                        {description.detail && (
                                          <span>{description.detail}</span>
                                        )}
                                        <details className="raw">
                                          <summary>Raw record</summary>
                                          <code>{e.reason}</code>
                                          <small>Event ID: {e.id}</small>
                                        </details>
                                      </td>
                                      <td>
                                        <div className="data-points">
                                          {f.values.run && (
                                            <span>Run {f.values.run}</span>
                                          )}
                                          {f.values.target && (
                                            <span>
                                              Target {f.values.target} mmHg
                                            </span>
                                          )}
                                          {f.values.duration && (
                                            <span>
                                              Hold{" "}
                                              {minutes(
                                                Number(f.values.duration),
                                              )}
                                            </span>
                                          )}
                                          {f.values.systolic && (
                                            <span>
                                              Estimated systolic{" "}
                                              {f.values.systolic} mmHg
                                            </span>
                                          )}
                                          {!Object.keys(f.values).length && (
                                            <span className="muted">—</span>
                                          )}
                                        </div>
                                      </td>
                                      <td>
                                        <span className="state">{e.state}</span>
                                        <small>{e.source}</small>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="empty">
                            No events have been uploaded for this connection
                            yet.
                          </p>
                        )}
                        <p className="data-note compact">
                          The current app does not upload continuous pressure
                          readings. Target pressure is a setting, not a measured
                          pressure trace. Run state is not a pump-output
                          measurement.
                        </p>
                        <details className="record-id">
                          <summary>Connection identifier</summary>
                          <code>{session.id}</code>
                        </details>
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
            <footer>
              Times use your browser’s timezone unless marked UTC. Patient-phone
              reported data · Research prototype.
            </footer>
          </main>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
