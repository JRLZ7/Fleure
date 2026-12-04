export type PressurePoint = {
    id: string;
    recorded: string;
    runId: number;
    pressureMmHg: number;
    targetMmHg: number;
    phase: string;
};
// Keep extrema visible when long recordings need fewer SVG points. Exports and
// storage still retain every actual sample, without interpolation or smoothing.
export function plotPoints(points: PressurePoint[]): PressurePoint[] {
    const sorted = [...points].sort((a, b) => a.recorded.localeCompare(b.recorded));
    if (sorted.length <= 600)
        return sorted;
    const result = [sorted[0]], size = Math.ceil((sorted.length - 2) / 298);
    for (let i = 1; i < sorted.length - 1; i += size) {
        const group = sorted.slice(i, Math.min(i + size, sorted.length - 1));
        let low = group[0], high = group[0];
        for (const p of group) {
            if (p.pressureMmHg < low.pressureMmHg)
                low = p;
            if (p.pressureMmHg > high.pressureMmHg)
                high = p;
        }
        result.push(...(low.id === high.id ? [low] : [low, high].sort((a, b) => a.recorded.localeCompare(b.recorded))));
    }
    result.push(sorted.at(-1)!);
    return result;
}
