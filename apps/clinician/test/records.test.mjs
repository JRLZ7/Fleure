import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runsFromEvents,
  eventText,
  eventCsv,
  connectionDuration,
} from "../src/records.ts";
let sequence = 0;
function event(reason, offset = 0) {
  const iso = new Date(Date.UTC(2026, 11, 2, 12, 0, offset)).toISOString();
  return {
    id: String(sequence++),
    session: "connection",
    recorded: iso,
    received: iso,
    reason,
    state: "off",
    source: "device",
  };
}
test("a ready/disconnected connection does not fabricate a treatment run", () => {
  assert.deepEqual(
    runsFromEvents([
      event("idle:none;target=200;duration=120;run=0"),
      event("disconnected", 2),
    ]),
    [],
  );
});
test("splits multiple runs and extracts settings without inferring actual pressure", () => {
  const result = runsFromEvents([
    event("pressurizing:none;target=200;duration=120;run=1"),
    event("running:none;target=200;duration=120;run=1", 5),
    event("completed:completed;target=200;duration=120;run=1", 125),
    event("pressurizing:none;target=175;duration=180;run=2", 130),
    event("stopped:physical_stop;target=175;duration=180;run=2", 135),
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].outcome, "Completed");
  assert.equal(result[0].target, 200);
  assert.equal(result[0].configuredSeconds, 120);
  assert.ok(result[0].holdStarted);
  assert.equal(result[1].outcome, "Stopped");
  assert.equal(result[1].target, 175);
  assert.equal(result[0].systolic, null);
});
test("no final device event means unconfirmed outcome even after disconnect", () => {
  const [run] = runsFromEvents([
    event("running:none;target=200;duration=120;run=1"),
    event("link_lost", 20),
  ]);
  assert.equal(run.outcome, "No final outcome");
  assert.equal(run.completed, null);
});
test("sorts uploaded events chronologically and retains BP warning data", () => {
  const [run] = runsFromEvents([
    event("stopped:app_stop;target=200;duration=120;run=3", 10),
    event("estimating_systolic:none;target=175;duration=120;run=3", 0),
    event("bp_high;systolic=190", 5),
  ]);
  assert.equal(run.systolic, 190);
  assert.equal(run.warnings.length, 1);
  assert.equal(run.outcome, "Stopped");
  assert.match(eventText(run.warnings[0]).title, /high/i);
});
test("actual faults retain the reason and do not assert a fixed timeout", () => {
  const e = event("fault:pressure_build_timeout;target=200;duration=120;run=1");
  const [run] = runsFromEvents([e]);
  assert.equal(run.outcome, "Fault");
  assert.equal(run.warnings.length, 1);
  assert.equal(eventText(e).detail, "Pressure-build deadline exceeded");
});
test("CSV preserves exact recorded values and escapes spreadsheet formulas", () => {
  const e = event('=HYPERLINK("bad")');
  const csv = eventCsv([e]);
  assert.ok(csv.includes(e.recorded));
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('""bad""'));
  assert.ok(csv.includes("raw_reason"));
});
test("an open connection is not represented as a completed treatment duration", () => {
  assert.equal(
    connectionDuration({ started: "2026-12-02T12:00:00Z", ended: null }),
    "No end uploaded",
  );
  assert.equal(
    connectionDuration({
      started: "2026-12-02T12:00:00Z",
      ended: "2026-12-02T12:02:05Z",
    }),
    "2:05",
  );
});
