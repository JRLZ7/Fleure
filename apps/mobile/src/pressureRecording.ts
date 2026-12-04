import type { Telemetry } from './protocol';
export type PressureSample = {
    id: string;
    recorded: string;
    runId: number;
    pressureMmHg: number;
    targetMmHg: number;
    phase: string;
};
// One sample/second plus phase/run changes. Repeated BLE read/notify frames
// must not create duplicate points or make stale values look like new readings.
export function shouldRecordPressure(previous: {
    frame: number;
    run: number;
    phase: string;
    at: number;
} | null, t: Telemetry, now: number): boolean {
    if (t.pressureMmHg === null || !Number.isFinite(t.pressureMmHg))
        return false;
    if (previous && previous.frame === t.frameCounter && previous.run === t.runId)
        return false;
    return !previous || previous.run !== t.runId || previous.phase !== t.phase || now - previous.at >= 1000;
}
