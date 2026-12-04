import React, { useState } from 'react';
import { plotPoints } from './pressure';
import type { PressurePoint } from './pressure';
export function PressurePlot({ points }: {
    points: PressurePoint[];
}) {
    const [run, setRun] = useState('all'), [cursor, setCursor] = useState(0);
    const runs = [...new Set(points.filter(p => p.runId > 0).map(p => p.runId))];
    const all = points.filter(p => run === 'all' || p.runId === Number(run));
    const data = plotPoints(all), index = Math.min(cursor, Math.max(0, data.length - 1));
    if (!points.length)
        return <p className="quiet-empty">No pressure readings uploaded.</p>;
    const W = 800, H = 235, L = 42, R = 16, T = 15, B = 30;
    const first = Date.parse(data[0]?.recorded || points[0].recorded), last = Date.parse(data.at(-1)?.recorded || points[0].recorded);
    const maximum = Math.max(50, ...data.map(p => Math.max(p.pressureMmHg, p.targetMmHg))), ymax = Math.ceil(maximum / 50) * 50;
    const x = (p: PressurePoint) => L + (Date.parse(p.recorded) - first) / Math.max(1, last - first) * (W - L - R), y = (p: number) => H - B - p / ymax * (H - T - B);
    const path = (field: 'pressureMmHg' | 'targetMmHg') => data.map((p, i) => `${!i || p.runId !== data[i - 1].runId || Date.parse(p.recorded) - Date.parse(data[i - 1].recorded) > 2500 ? 'M' : 'L'}${x(p)},${y(p[field])}`).join(' ');
    const selected = data[index];
    return <section className="pressure-section"><div className="plot-heading"><h3>Pressure</h3>{runs.length > 1 && <select aria-label="Pressure graph run" value={run} onChange={e => { setRun(e.target.value); setCursor(0); }}><option value="all">All runs</option>{runs.map(id => <option key={id} value={id}>Run {id}</option>)}</select>}<div className="plot-legend"><span><i />Measured</span><span><i className="target-line"/>Target</span></div></div>
 {data.length > 0 && <><svg viewBox={`0 0 ${W} ${H}`} className="pressure-plot" role="img" aria-label="Recorded pressure points in millimeters of mercury over elapsed time" onPointerMove={e => { const rect = e.currentTarget.getBoundingClientRect(), position = (e.clientX - rect.left) / rect.width * W; let nearest = 0; data.forEach((p, i) => { if (Math.abs(x(p) - position) < Math.abs(x(data[nearest]) - position))
            nearest = i; }); setCursor(nearest); }}>
 {[0, 1, 2, 3, 4].map(n => <g key={n}><line x1={L} x2={W - R} y1={y(ymax * n / 4)} y2={y(ymax * n / 4)} stroke="#e4e9e2"/><text x={L - 8} y={y(ymax * n / 4) + 4} textAnchor="end">{(ymax * n / 4).toFixed(0)}</text></g>)}
 {[0, 1, 2, 3, 4].map(n => <text key={n} x={L + (W - L - R) * n / 4} y={H - 7} textAnchor="middle">{((last - first) * n / 4 / 60000).toFixed(1)}m</text>)}
 <path d={path('targetMmHg')} stroke="#a0aaa2" strokeWidth="1.5" fill="none" strokeDasharray="5 4"/><path d={path('pressureMmHg')} stroke="#17685d" strokeWidth="1" fill="none" opacity=".4"/>
 {data.map((p, i) => <circle key={p.id} cx={x(p)} cy={y(p.pressureMmHg)} r={i === index ? 4.5 : 2.4} fill="#17685d" opacity={i === index ? 1 : .7}/>)}
 </svg><div className="plot-detail"><span>{selected.pressureMmHg.toFixed(1)} mmHg <small>· target {selected.targetMmHg} · {new Date(selected.recorded).toLocaleTimeString()}</small></span><input aria-label="Inspect pressure point" type="range" min="0" max={Math.max(0, data.length - 1)} value={index} onChange={e => setCursor(Number(e.target.value))}/><small>{all.length} readings{data.length < all.length ? ` · ${data.length} plotted` : ''}</small></div></>}
 </section>;
}
