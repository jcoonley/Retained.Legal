// E2E test for intake wizard + outbox events
// Requires backend running (default http://127.0.0.1:8787)

const BASE = process.env.API_BASE || 'http://127.0.0.1:8787';
const SERVICE_TOKEN = process.env.N8N_SERVICE_TOKEN || 'dev-internal-token';

async function ensure(ok, msg, res) {
  if (!ok) {
    const body = res && typeof res.text === 'function' ? await res.text() : '';
    throw new Error(`${msg}: ${res ? res.status : ''} ${body}`);
  }
}

async function main() {
  try {
    console.log('[1] Auth (dev)');
    const idToken = 'dev:intake-e2e@example.com:Intake E2E';
    const authRes = await fetch(`${BASE}/auth/google/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken })
    });
    await ensure(authRes.ok, 'auth failed', authRes);
    const auth = await authRes.json();
    console.log('  user token acquired. needsOnboarding=', auth.needsOnboarding);

    console.log('[2] Create new intake session');
    const createRes = await fetch(`${BASE}/intake/session`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': `Bearer ${auth.token}`
      },
      body: JSON.stringify({ resume: false, matterType: 'general' })
    });
    await ensure(createRes.ok, 'create session failed', createRes);
    const created = await createRes.json();
    const sessionId = created.session && created.session.id;
    console.log('  session id:', sessionId);

    console.log('[3] Save two steps');
    const step1 = await fetch(`${BASE}/intake/session/${sessionId}/step`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': `Bearer ${auth.token}`
      },
      body: JSON.stringify({ step: 'contact_info', data: { provided: true, fields: 3 }, valid: true })
    });
    await ensure(step1.ok, 'save step1 failed', step1);

    const step2 = await fetch(`${BASE}/intake/session/${sessionId}/step`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': `Bearer ${auth.token}`
      },
      body: JSON.stringify({ step: 'matter_details', data: { type: 'NDA', urgency: 'low' }, valid: true })
    });
    await ensure(step2.ok, 'save step2 failed', step2);

    console.log('[4] Finalize session');
    const finRes = await fetch(`${BASE}/intake/session/${sessionId}/finalize`, {
      method: 'POST',
      headers: {
        'authorization': `Bearer ${auth.token}`
      }
    });
    await ensure(finRes.ok, 'finalize failed', finRes);

    console.log('[5] List outbox and find intake events');
    const listRes = await fetch(`${BASE}/events/outbox?limit=50`, {
      headers: { 'x-internal-token': SERVICE_TOKEN }
    });
    await ensure(listRes.ok, 'list outbox failed', listRes);
    const events = await listRes.json();
    const mine = Array.isArray(events)
      ? events.filter(e => e && e.payload_public && e.payload_public.session_id === sessionId)
      : [];
    console.log(`  Found ${mine.length} intake events for session`);

    console.log('[6] Ack my intake events');
    for (const e of mine) {
      const ackRes = await fetch(`${BASE}/events/outbox/${e.id}/ack`, {
        method: 'POST',
        headers: { 'x-internal-token': SERVICE_TOKEN }
      });
      await ensure(ackRes.ok, `ack failed for ${e.id}`, ackRes);
    }

    console.log('Intake E2E test complete.');
  } catch (e) {
    console.error('E2E intake error:', e);
    process.exitCode = 1;
  }
}

main();
