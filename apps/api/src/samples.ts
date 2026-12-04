import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
export function installSamples<User extends {
    id: string;
    role: string;
}>(app: Express, db: DatabaseSync, canRead: (user: User, patient: string) => boolean) {
    db.exec(`CREATE TABLE IF NOT EXISTS session_pressure_samples(id TEXT PRIMARY KEY,session TEXT NOT NULL REFERENCES sessions(id),recorded TEXT NOT NULL,run_id INTEGER NOT NULL,pressure REAL NOT NULL,target REAL NOT NULL,phase TEXT NOT NULL);CREATE INDEX IF NOT EXISTS session_samples_by_time ON session_pressure_samples(session,recorded);`);
    app.get('/api/sessions/:id/samples', (req, res) => {
        const session = db.prepare('SELECT * FROM sessions WHERE id=?').get(String(req.params.id));
        if (!session || !canRead(res.locals.user, String(session.patient))) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }
        res.json(db.prepare('SELECT id,recorded,run_id AS runId,pressure AS pressureMmHg,target AS targetMmHg,phase FROM session_pressure_samples WHERE session=? ORDER BY recorded,id').all(String(req.params.id)));
    });
    const schema = z.array(z.object({ id: z.uuid(), recorded: z.iso.datetime(), runId: z.number().int().min(0).max(4294967295), pressureMmHg: z.number().finite().min(0).max(6553.4), targetMmHg: z.number().int().min(0).max(300), phase: z.enum(['idle', 'estimating_systolic', 'pressurizing', 'running', 'completed', 'stopped', 'fault']) }).strict()).min(1).max(100);
    app.post('/api/sessions/:id/samples', (req, res) => {
        const id = String(req.params.id), session = db.prepare('SELECT * FROM sessions WHERE id=?').get(id);
        if (!session || res.locals.user.role !== 'patient' || session.patient !== res.locals.user.id || session.mode !== 'hardware') {
            res.status(404).json({ error: 'Hardware session not found' });
            return;
        }
        const body = schema.safeParse(req.body);
        if (!body.success || body.data.some(s => Date.parse(s.recorded) < Date.parse(String(session.started)) || (session.ended && Date.parse(s.recorded) > Date.parse(String(session.ended))))) {
            res.status(400).json({ error: 'Invalid pressure samples or session timestamps' });
            return;
        }
        db.exec('BEGIN');
        try {
            for (const p of body.data) {
                const existing = db.prepare('SELECT * FROM session_pressure_samples WHERE id=?').get(p.id);
                if (existing && (existing.session !== id || existing.recorded !== p.recorded || existing.run_id !== p.runId || existing.pressure !== p.pressureMmHg || existing.target !== p.targetMmHg || existing.phase !== p.phase))
                    throw new Error('Conflict');
                db.prepare('INSERT OR IGNORE INTO session_pressure_samples VALUES(?,?,?,?,?,?,?)').run(p.id, id, p.recorded, p.runId, p.pressureMmHg, p.targetMmHg, p.phase);
            }
            db.exec('COMMIT');
            res.json({ accepted: body.data.length });
        }
        catch {
            db.exec('ROLLBACK');
            res.status(409).json({ error: 'Pressure sample ID conflict' });
        }
    });
}
