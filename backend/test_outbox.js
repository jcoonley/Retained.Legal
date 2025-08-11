// E2E test for integration outbox
// Requires backend running on http://127.0.0.1:8787

const BASE = process.env.API_BASE || 'http://127.0.0.1:8787';
const SERVICE_TOKEN = process.env.N8N_SERVICE_TOKEN || 'dev-internal-token';

async function main() {
  try {
    // 1) Auth with dev token
    const idToken = 'dev:outbox-node-test@example.com:Outbox Node Test';
    const authRes = await fetch(`${BASE}/auth/google/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken })
    });
    if (!authRes.ok) throw new Error(`auth failed: ${authRes.status} ${await authRes.text()}`);
    const auth = await authRes.json();
    console.log('auth.needsOnboarding:', auth.needsOnboarding);

    // 2) Complete onboarding
    const upRes = await fetch(`${BASE}/user/update_legal`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': `Bearer ${auth.token}`
      },
      body: JSON.stringify({ acceptedTos: true, acceptedDisclaimers: true, texasOnlyConfirmed: true })
    });
    if (!upRes.ok) throw new Error(`update_legal failed: ${upRes.status} ${await upRes.text()}`);
    const upd = await upRes.json();
    console.log('newly_onboarded:', upd.newly_onboarded);

    // 3) List events
    const listRes = await fetch(`${BASE}/events/outbox?limit=10`, {
      headers: { 'x-internal-token': SERVICE_TOKEN }
    });
    if (!listRes.ok) throw new Error(`list outbox failed: ${listRes.status} ${await listRes.text()}`);
    const events = await listRes.json();
    console.log('events count:', Array.isArray(events) ? events.length : (events ? 1 : 0));
    console.log('events sample:', events);

    // 4) Ack first event if any
    const firstId = Array.isArray(events) && events.length ? events[0].id : (events && events.id);
    if (firstId) {
      const ackRes = await fetch(`${BASE}/events/outbox/${firstId}/ack`, {
        method: 'POST',
        headers: { 'x-internal-token': SERVICE_TOKEN }
      });
      if (!ackRes.ok) throw new Error(`ack failed: ${ackRes.status} ${await ackRes.text()}`);
      const ack = await ackRes.json();
      console.log('ack:', ack);
    }

    console.log('Outbox E2E test complete.');
  } catch (e) {
    console.error('E2E error:', e);
    process.exitCode = 1;
  }
}

main();
