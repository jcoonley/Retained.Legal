// Minimal Backend API for Retained.Legal (API_BASE)
// Provides: /auth/google/verify, /user/me, /user/update_legal, /content/education
// Dev-friendly with optional Google verify bypass.

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8787;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const ALLOW_DEV_GOOGLE = process.env.ALLOW_DEV_GOOGLE === '1';
const CORS_ORIGINS = (process.env.CORS_ORIGINS || 'http://127.0.0.1:5500,http://localhost:5500').split(',');
const N8N_SERVICE_TOKEN = process.env.N8N_SERVICE_TOKEN || '';

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cors({
  origin: function(origin, cb) {
    if (!origin) return cb(null, true); // allow non-browser clients
    if (CORS_ORIGINS.includes(origin)) return cb(null, true);
    // In dev, be permissive but log
    console.warn('CORS: rejecting origin (dev-permit):', origin);
    return cb(null, true);
  }
}));

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// In-memory stores (replace with DB in production)
const users = new Map(); // key: provider|provider_id -> user
const usersById = new Map(); // key: id -> user
const userLegal = new Map(); // key: userId -> { accepted_tos_at, accepted_disclaimers_at, texas_only_confirmed_at }

const educationArticles = [
  {
    slug: 'getting-started',
    title: 'Getting Started with Privileged AI',
    category: 'general',
    body_md: '# Welcome to Retained.Legal\n\nYour AI workspace is protected by attorney-client privilege.\n\n- Sign in securely (Google OAuth).\n- Complete onboarding (TOS, Disclaimers, Texas-only).\n- Access member-only Legal Education.'
  },
  {
    slug: 'texas-disclosures',
    title: 'Texas-Specific Disclosures',
    category: 'texas',
    body_md: 'This content is optimized for Texas residents and businesses.\n\n> Always confirm jurisdictional applicability.'
  },
  // Overview category (placeholders)
  {
    slug: 'thinking-like-a-lawyer',
    title: 'Thinking Like a Lawyer',
    category: 'overview',
    body_md: '# Thinking Like a Lawyer\n\nComing soon. This section will cover analytical frameworks, issue spotting, and structured reasoning.'
  },
  {
    slug: 'understanding-contracts',
    title: 'Understanding Contracts',
    category: 'overview',
    body_md: '# Understanding Contracts\n\nComing soon. This section will explain key clauses, negotiations, and risk allocation.'
  },
  {
    slug: 'using-this-site',
    title: 'Using this Site',
    category: 'overview',
    body_md: '# Using this Site\n\nComing soon. This section will provide tips for getting the most out of Retained.Legal.'
  }
];

// -----------------------------
// Load Self-Help Guides (Markdown) from repository directory
// -----------------------------
function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function inferTitleFromFilename(name) {
  const base = String(name || '').replace(/\.md$/i, '');
  const cleaned = base.replace(/^Guide[_\s-]*/i, '').replace(/_/g, ' ').replace(/-/g, ' ');
  const noSuffix = cleaned.replace(/\bguide$/i, '');
  return noSuffix.replace(/\s+/g, ' ').trim();
}

function extractTitleFromMarkdown(md) {
  const m = /^#\s+(.+)\s*$/m.exec(md || '');
  return m ? m[1].trim() : null;
}

function loadGuidesFromDir() {
  try {
    const guidesDir = path.resolve(__dirname, '..', 'Retained.Legal Self-Help Guides');
    if (!fs.existsSync(guidesDir)) {
      console.warn('[guides] directory not found:', guidesDir);
      return [];
    }
    const files = fs.readdirSync(guidesDir, { withFileTypes: true })
      .filter(d => d.isFile() && /\.md$/i.test(d.name));
    const loaded = [];
    for (const f of files) {
      try {
        const full = path.join(guidesDir, f.name);
        const md = fs.readFileSync(full, 'utf8');
        const title = extractTitleFromMarkdown(md) || inferTitleFromFilename(f.name);
        const slug = slugify(inferTitleFromFilename(f.name));
        loaded.push({ slug, title, category: 'guide', body_md: md });
      } catch (e) {
        console.warn('[guides] failed to load file', f.name, e?.message || e);
      }
    }
    console.log(`[guides] loaded ${loaded.length} guides`);
    return loaded;
  } catch (e) {
    console.warn('[guides] load error:', e?.message || e);
    return [];
  }
}

// Merge guides into educationArticles (avoid duplicates by slug)
try {
  const guides = loadGuidesFromDir();
  for (const g of guides) {
    if (!educationArticles.find(a => a.slug === g.slug)) educationArticles.push(g);
  }
} catch (_) {}

// Optional: load manifest order for guides
let guideOrder = new Map();
function loadGuidesOrderFromManifest() {
  try {
    const manifestPath = path.resolve(__dirname, '..', 'Retained.Legal Self-Help Guides', 'manifest.json');
    if (!fs.existsSync(manifestPath)) return;
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const json = JSON.parse(raw);
    const files = Array.isArray(json.files) ? json.files : [];
    const order = new Map();
    files.forEach((f, idx) => {
      const fn = typeof f === 'string' ? f : f.filename;
      if (!fn) return;
      const titleish = inferTitleFromFilename(fn);
      const slug = slugify(titleish);
      order.set(slug, idx);
    });
    guideOrder = order;
    console.log(`[guides] manifest order loaded for ${order.size} items`);
  } catch (e) {
    console.warn('[guides] manifest parse error:', e?.message || e);
  }
}
loadGuidesOrderFromManifest();

function keyForUser(provider, provider_id) { return `${provider}|${provider_id}`; }

function upsertUser({ provider = 'google', provider_id, email, name }) {
  const k = keyForUser(provider, provider_id);
  let u = users.get(k);
  if (!u) {
    u = {
      id: crypto.randomUUID(),
      email: email || '',
      name: name || '',
      provider,
      provider_id,
      created_at: new Date().toISOString()
    };
    users.set(k, u);
    usersById.set(u.id, u);
  } else {
    // keep name/email fresh if provided
    if (email && email !== u.email) u.email = email;
    if (name && name !== u.name) u.name = name;
  }
  return u;
}

async function verifyGoogleIdToken(idToken) {
  if (googleClient) {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    return { sub: payload.sub, email: payload.email, name: payload.name };
  }
  if (ALLOW_DEV_GOOGLE) {
    // Dev backdoor: idToken='dev' or 'dev:email=name'
    if (typeof idToken === 'string' && idToken.startsWith('dev')) {
      let email = 'dev@example.com';
      let name = 'Dev User';
      const parts = idToken.split(':');
      if (parts[1]) email = parts[1];
      if (parts[2]) name = parts[2];
      // Use unique sub per email so dev testing creates distinct users
      return { sub: `dev:${email}`, email, name };
    }
  }
  const err = new Error('Google verification disabled and dev token not allowed');
  err.status = 400;
  throw err;
}

function signJwt(user) {
  const payload = { sub: user.id, email: user.email };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '2h' });
}

function authMiddleware(req, res, next) {
  const h = req.headers['authorization'] || '';
  const m = /^Bearer (.+)$/.exec(h);
  if (!m) return res.status(401).send('Missing bearer token');
  try {
    const decoded = jwt.verify(m[1], JWT_SECRET);
    req.auth = decoded;
    next();
  } catch (e) {
    return res.status(401).send('Invalid token');
  }
}

// Internal auth for n8n/event consumer using a shared service token
function internalAuthMiddleware(req, res, next) {
  const token = req.headers['x-internal-token'];
  if (!N8N_SERVICE_TOKEN) return res.status(503).send('Internal token not configured');
  if (!token || token !== N8N_SERVICE_TOKEN) return res.status(403).send('Forbidden');
  next();
}

// In-memory Integration Outbox (non-PII)
const outbox = new Map(); // id -> event
function emitEvent(topic, entity_type, entity_id, payload_public = {}) {
  const event = {
    id: crypto.randomUUID(),
    topic,
    entity_type,
    entity_id: String(entity_id),
    payload_public,
    created_at: new Date().toISOString(),
    delivered_at: null,
    acked_at: null
  };
  outbox.set(event.id, event);
  return event;
}

// Events Outbox API (token-protected)
app.get('/events/outbox', internalAuthMiddleware, (req, res) => {
  const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 100, 1000));
  const status = String(req.query.status || 'pending');
  const ordered = Array.from(outbox.values()).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const filtered = ordered.filter(e => {
    if (status === 'pending') return !e.delivered_at;
    if (status === 'delivered') return !!e.delivered_at && !e.acked_at;
    if (status === 'acked') return !!e.acked_at;
    return true;
  }).slice(0, limit);
  const nowIso = new Date().toISOString();
  for (const e of filtered) {
    if (!e.delivered_at) e.delivered_at = nowIso;
  }
  res.json(filtered);
});

app.get('/events/outbox/:id', internalAuthMiddleware, (req, res) => {
  const e = outbox.get(req.params.id);
  if (!e) return res.status(404).send('Not found');
  if (!e.delivered_at) e.delivered_at = new Date().toISOString();
  res.json(e);
});

app.post('/events/outbox/:id/ack', internalAuthMiddleware, (req, res) => {
  const e = outbox.get(req.params.id);
  if (!e) return res.status(404).send('Not found');
  if (!e.delivered_at) e.delivered_at = new Date().toISOString();
  e.acked_at = new Date().toISOString();
  res.json({ ok: true, id: e.id, acked_at: e.acked_at });
});

// -----------------------------
// Intake Wizard (in-memory)
// -----------------------------
const intakeSessions = new Map(); // id -> { id, user_id, status, matter_type, steps: { [step]: { data, valid, saved_at } }, created_at, updated_at, completed_at }

function createIntakeSession(userId, matterType = 'general') {
  const s = {
    id: crypto.randomUUID(),
    user_id: userId,
    status: 'active',
    matter_type: matterType,
    steps: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    completed_at: null
  };
  intakeSessions.set(s.id, s);
  emitEvent('intake.session.created', 'intake_session', s.id, {
    session_id: s.id,
    matter_type: s.matter_type
  });
  return s;
}

function getUserActiveSession(userId) {
  for (const s of intakeSessions.values()) {
    if (s.user_id === userId && s.status === 'active') return s;
  }
  return null;
}

function userOwnsSession(userId, session) {
  return session && session.user_id === userId;
}

// Create or resume session
app.post('/intake/session', authMiddleware, (req, res) => {
  const userId = req.auth.sub;
  const { resume = true, matterType = 'general' } = req.body || {};
  if (resume) {
    const existing = getUserActiveSession(userId);
    if (existing) return res.json({ session: existing, resumed: true });
  }
  const created = createIntakeSession(userId, matterType);
  return res.json({ session: created, resumed: false });
});

// Get current active session (or latest if none active)
app.get('/intake/session', authMiddleware, (req, res) => {
  const userId = req.auth.sub;
  let active = getUserActiveSession(userId);
  if (active) return res.json({ session: active });
  // find latest by updated_at for user
  let latest = null;
  for (const s of intakeSessions.values()) {
    if (s.user_id !== userId) continue;
    if (!latest || new Date(s.updated_at) > new Date(latest.updated_at)) latest = s;
  }
  if (!latest) return res.status(404).send('No session');
  return res.json({ session: latest });
});

// Get a specific session
app.get('/intake/session/:id', authMiddleware, (req, res) => {
  const userId = req.auth.sub;
  const s = intakeSessions.get(req.params.id);
  if (!s || !userOwnsSession(userId, s)) return res.status(404).send('Not found');
  res.json({ session: s });
});

// Save step data
app.post('/intake/session/:id/step', authMiddleware, (req, res) => {
  const userId = req.auth.sub;
  const s = intakeSessions.get(req.params.id);
  if (!s || !userOwnsSession(userId, s)) return res.status(404).send('Not found');
  if (s.status !== 'active') return res.status(400).send('Session not active');
  const { step, data, valid = true } = req.body || {};
  if (typeof step !== 'string' || !step.trim()) return res.status(400).send('step is required');
  if (typeof data !== 'object' || data === null) return res.status(400).send('data object required');
  // basic size guard (approximate)
  try {
    const size = Buffer.byteLength(JSON.stringify(data), 'utf8');
    if (size > 200 * 1024) return res.status(413).send('step data too large');
  } catch (_) {}
  s.steps[step] = { data, valid: !!valid, saved_at: new Date().toISOString() };
  s.updated_at = new Date().toISOString();
  const completedSteps = Object.keys(s.steps).length;
  emitEvent('intake.step_saved', 'intake_session', s.id, {
    session_id: s.id,
    step: step,
    completed_steps: completedSteps
  });
  res.json({ ok: true, session: s, progress: { completed_steps: completedSteps } });
});

// Finalize session
app.post('/intake/session/:id/finalize', authMiddleware, (req, res) => {
  const userId = req.auth.sub;
  const s = intakeSessions.get(req.params.id);
  if (!s || !userOwnsSession(userId, s)) return res.status(404).send('Not found');
  if (s.status !== 'active') return res.status(400).send('Session not active');
  s.status = 'completed';
  s.completed_at = new Date().toISOString();
  s.updated_at = s.completed_at;
  const stepsCount = Object.keys(s.steps).length;
  emitEvent('intake.completed', 'intake_session', s.id, {
    session_id: s.id,
    steps_count: stepsCount
  });
  res.json({ ok: true, session: s });
});

app.get('/healthz', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.post('/auth/google/verify', async (req, res) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) return res.status(400).send('idToken required');
    const { sub, email, name } = await verifyGoogleIdToken(idToken);
    const user = upsertUser({ provider: 'google', provider_id: sub, email, name });
    const legal = userLegal.get(user.id) || {};
    const needsOnboarding = !(legal.accepted_tos_at && legal.accepted_disclaimers_at && legal.texas_only_confirmed_at);
    const token = signJwt(user);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name }, needsOnboarding });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).send(e.message || 'Auth failed');
  }
});

app.get('/user/me', authMiddleware, (req, res) => {
  const user = usersById.get(req.auth.sub);
  if (!user) return res.status(404).send('User not found');
  const legal = userLegal.get(user.id) || {};
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    legal: {
      accepted_tos_at: legal.accepted_tos_at || null,
      accepted_disclaimers_at: legal.accepted_disclaimers_at || null,
      texas_only_confirmed_at: legal.texas_only_confirmed_at || null
    }
  });
});

app.post('/user/update_legal', authMiddleware, (req, res) => {
  const { acceptedTos, acceptedDisclaimers, texasOnlyConfirmed } = req.body || {};
  if (![acceptedTos, acceptedDisclaimers, texasOnlyConfirmed].every(v => typeof v === 'boolean')) {
    return res.status(400).send('All three booleans are required');
  }
  const now = new Date().toISOString();
  const current = userLegal.get(req.auth.sub) || {};
  const updated = { ...current };
  const beforeComplete = !!(current.accepted_tos_at && current.accepted_disclaimers_at && current.texas_only_confirmed_at);
  if (acceptedTos) updated.accepted_tos_at = updated.accepted_tos_at || now;
  if (acceptedDisclaimers) updated.accepted_disclaimers_at = updated.accepted_disclaimers_at || now;
  if (texasOnlyConfirmed) updated.texas_only_confirmed_at = updated.texas_only_confirmed_at || now;
  userLegal.set(req.auth.sub, updated);
  const afterComplete = !!(updated.accepted_tos_at && updated.accepted_disclaimers_at && updated.texas_only_confirmed_at);
  if (!beforeComplete && afterComplete) {
    const user = usersById.get(req.auth.sub);
    if (user) {
      const emailHash = user.email ? crypto.createHash('sha256').update(user.email.toLowerCase()).digest('hex') : null;
      emitEvent('user.onboarded', 'user', user.id, {
        user_public_id: user.id,
        email_hash: emailHash,
        legal: { tos: true, disclaimers: true, texas_only: true }
      });
    }
  }
  res.json({ ok: true, legal: updated, newly_onboarded: !beforeComplete && afterComplete });
});

app.get('/content/education', authMiddleware, (req, res) => {
  const { category } = req.query;
  const filtered = category ? educationArticles.filter(a => (a.category || '') === category) : educationArticles;
  const ordered = filtered.slice().sort((a, b) => {
    // Pin core intros at top
    const pin = new Map([
      ['getting-started', -2],
      ['texas-disclosures', -1]
    ]);
    const aPin = pin.has(a.slug) ? pin.get(a.slug) : null;
    const bPin = pin.has(b.slug) ? pin.get(b.slug) : null;
    if (aPin !== null || bPin !== null) {
      if (aPin === bPin) return 0;
      return (aPin ?? 0) - (bPin ?? 0);
    }
    // Then guides by manifest order if present
    const aIdx = guideOrder.has(a.slug) ? guideOrder.get(a.slug) : Number.MAX_SAFE_INTEGER;
    const bIdx = guideOrder.has(b.slug) ? guideOrder.get(b.slug) : Number.MAX_SAFE_INTEGER;
    if (aIdx !== bIdx) return aIdx - bIdx;
    // Fallback by title
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
  const out = ordered.map(a => ({ slug: a.slug, title: a.title, category: a.category || null }));
  res.json(out);
});

app.get('/content/education/:slug', authMiddleware, (req, res) => {
  const slug = req.params.slug;
  const art = educationArticles.find(a => a.slug === slug);
  if (!art) return res.status(404).send('Not found');
  res.json({ slug: art.slug, title: art.title, body_md: art.body_md });
});

app.listen(PORT, () => {
  console.log(`Retained.Legal minimal backend listening on http://127.0.0.1:${PORT}`);
  if (!GOOGLE_CLIENT_ID && !ALLOW_DEV_GOOGLE) {
    console.warn('GOOGLE_CLIENT_ID not set. Set ALLOW_DEV_GOOGLE=1 for dev-only auth.');
  }
});
