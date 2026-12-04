import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
test('pressure points upload through the patient API and remain assigned-clinician only', async () => {
    const { app, db } = createApp(':memory:', 'pressure-test-password');
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${(server.address() as {
        port: number;
    }).port}/api`;
    const req = (path: string, token = '', method = 'GET', body?: unknown) => fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    try {
        const login = async (email: string) => (await (await req('/login', '', 'POST', { email, password: 'pressure-test-password' })).json()).token;
        const patient = await login('patient@fleure.local'), clinician = await login('clinician@fleure.local'), other = await login('other@fleure.local');
        const id = randomUUID(), started = '2026-12-04T12:00:00.000Z';
        await req('/sessions', patient, 'POST', { id, device: 'test', mode: 'hardware', started });
        assert.equal((await req(`/sessions/${id}/samples`)).status, 401);
        assert.deepEqual(await (await req(`/sessions/${id}/samples`, clinician)).json(), []);
        const p = { id: randomUUID(), runId: 1, recorded: '2026-12-04T12:00:05.000Z', pressureMmHg: 198.4, targetMmHg: 200, phase: 'running' };
        assert.equal((await req(`/sessions/${id}/samples`, other, 'POST', [p])).status, 404);
        assert.equal((await req(`/sessions/${id}/samples`, clinician, 'POST', [p])).status, 404);
        assert.equal((await req(`/sessions/${id}/samples`, patient, 'POST', [{ ...p, pressureMmHg: -2 }])).status, 400);
        assert.equal((await req(`/sessions/${id}/samples`, patient, 'POST', [{ ...p, recorded: '2026-12-03T12:00:00.000Z' }])).status, 400);
        for (let i = 0; i < 2; i++)
            assert.equal((await req(`/sessions/${id}/samples`, patient, 'POST', [p])).status, 200);
        assert.equal((await req(`/sessions/${id}/samples`, patient, 'POST', [{ ...p, id: randomUUID(), recorded: '2026-12-04T12:00:06.000Z' }, { ...p, pressureMmHg: 199 }])).status, 409);
        assert.deepEqual(await (await req(`/sessions/${id}/samples`, clinician)).json(), [p]);
        assert.equal((await req(`/sessions/${id}/samples`, other)).status, 404);
        await req(`/sessions/${id}`, patient, 'PATCH', { ended: '2026-12-04T12:01:00.000Z' });
        assert.equal((await req(`/sessions/${id}/samples`, patient, 'POST', [{ ...p, id: randomUUID(), recorded: '2026-12-04T12:02:00.000Z' }])).status, 400);
    }
    finally {
        await new Promise<void>(r => server.close(() => r()));
        db.close();
    }
});
