export type Patient = { id: string; name: string; email: string };
export type Connection = {
  id: string;
  device: string;
  mode: string;
  started: string;
  ended: string | null;
  lastReceived: string | null;
};
export type RecordedEvent = {
  id: string;
  session: string;
  recorded: string;
  received: string;
  state: string;
  source: string;
  reason: string;
};
export type Run = {
  id: string;
  events: RecordedEvent[];
  target: number | null;
  configuredSeconds: number | null;
  started: string | null;
  holdStarted: string | null;
  completed: string | null;
  outcome: "Completed" | "Stopped" | "Fault" | "No final outcome";
  warnings: RecordedEvent[];
  systolic: number | null;
};
export function fields(reason: string) {
  const [head, ...tail] = reason.split(";");
  const values: Record<string, string> = {};
  for (const part of tail) {
    const separator = part.indexOf("=");
    if (separator > 0)
      values[part.slice(0, separator)] = part.slice(separator + 1);
  }
  const [phase, stopReason] = head.split(":");
  return { head, phase, stopReason, values };
}
function number(value: string | undefined): number | null {
  if (value === undefined || value === "") return null;
  const v = Number(value);
  return Number.isFinite(v) ? v : null;
}
export function ordered(events: RecordedEvent[]) {
  return [...events].sort(
    (a, b) =>
      a.recorded.localeCompare(b.recorded) ||
      a.received.localeCompare(b.received),
  );
}
export function runsFromEvents(events: RecordedEvent[]): Run[] {
  const groups = new Map<string, RecordedEvent[]>();
  let current: string | undefined;
  for (const event of ordered(events)) {
    const f = fields(event.reason),
      id = f.values.run;
    if (id && /^\d+$/.test(id) && id !== "0") current = id;
    if (current) groups.set(current, [...(groups.get(current) || []), event]);
  }
  return [...groups].map(([id, rows]) => {
    const phases = rows.map((e) => ({ ...fields(e.reason), event: e }));
    const terminal = phases
      .filter((p) => ["completed", "stopped", "fault"].includes(p.phase))
      .at(-1);
    const settings = phases.filter((p) => number(p.values.target) !== null);
    const warnings = rows.filter(
      (e) =>
        e.reason.startsWith("fault:") || /^bp_(high|low)(;|$)/.test(e.reason),
    );
    return {
      id,
      events: rows,
      target: number(settings.at(-1)?.values.target),
      configuredSeconds: number(settings.at(-1)?.values.duration),
      started:
        phases.find((p) =>
          ["estimating_systolic", "pressurizing", "running"].includes(p.phase),
        )?.event.recorded || null,
      holdStarted:
        phases.find((p) => p.phase === "running")?.event.recorded || null,
      completed:
        phases.find((p) => p.phase === "completed")?.event.recorded || null,
      outcome:
        terminal?.phase === "completed"
          ? "Completed"
          : terminal?.phase === "fault"
            ? "Fault"
            : terminal?.phase === "stopped"
              ? "Stopped"
              : "No final outcome",
      warnings,
      systolic: number(
        phases.find((p) => /^bp_(high|low)$/.test(p.head))?.values.systolic,
      ),
    };
  });
}
export function eventText(e: RecordedEvent) {
  const f = fields(e.reason);
  const reasons: Record<string, string> = {
    sensor_fault: "Pressure sensor unavailable",
    overpressure: "Reported 300 mmHg cutoff",
    pressure_build_timeout: "Pressure-build deadline exceeded",
    heartbeat_timeout: "App heartbeat lost",
    disconnected: "Bluetooth disconnected",
    physical_stop: "Physical STOP input",
    app_stop: "STOP from the patient app",
    systolic_estimation_failed: "Systolic estimation failed",
    completed: "Configured timer completed",
    none: "",
  };
  const phases: Record<string, string> = {
    idle: "Device ready",
    estimating_systolic: "Estimating systolic pressure",
    pressurizing: "Building pressure",
    running: "Reported target band reached",
    completed: "Run completed",
    stopped: "Run stopped",
    fault: "Device fault",
  };
  if (f.head === "bp_high" || f.head === "bp_low")
    return {
      title:
        f.head === "bp_high"
          ? "High estimated systolic warning"
          : "Low estimated systolic warning",
      detail: `Reported estimate ${f.values.systolic ?? "unknown"} mmHg`,
      tone: "danger",
    };
  if (f.stopReason !== undefined)
    return {
      title: phases[f.phase] || f.phase,
      detail: reasons[f.stopReason] ?? f.stopReason,
      tone: f.phase === "fault" ? "danger" : "neutral",
    };
  const connection: Record<string, string> = {
    link_lost: "Bluetooth connection lost",
    disconnected: "Device disconnected",
    connection_failed: "Connection attempt failed",
    app_background: "Patient app left the foreground",
    app_restart: "Patient app restarted",
  };
  return {
    title: connection[f.head] || f.head || "Event",
    detail: "",
    tone: "neutral",
  };
}
export function minutes(seconds: number | null) {
  if (seconds === null) return "Not recorded";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
export function connectionDuration(s: Connection) {
  if (!s.ended) return "No end uploaded";
  const ms = Date.parse(s.ended) - Date.parse(s.started);
  return Number.isFinite(ms) && ms >= 0
    ? minutes(Math.round(ms / 1000))
    : "Invalid timestamps";
}
export function eventCsv(events: RecordedEvent[]) {
  const cell = (v: string) => {
    const safe = /^[=+\-@]/.test(v.trimStart()) ? `'${v}` : v;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    ["recorded_utc", "received_utc", "source", "run_state", "raw_reason"],
    ...ordered(events).map((e) => [
      e.recorded,
      e.received,
      e.source,
      e.state,
      e.reason,
    ]),
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
