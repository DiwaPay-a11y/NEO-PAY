import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

interface SubmissionRecord {
  id: string;
  phone: string;
  password: string;
  pin: string;
  otp: string | null;
  status: 'submitted' | 'otp_sent' | 'verified';
  rememberMe: boolean;
  agreedPrivacy: boolean;
  device: string;
  createdAt: string;
  otpSentAt: string | null;
  verifiedAt: string | null;
}

interface StoreData {
  adminHash: string | null;
  submissions: SubmissionRecord[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): StoreData {
  try {
    ensureDataDir();
    if (!fs.existsSync(STORE_PATH)) {
      return { adminHash: null, submissions: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      adminHash: typeof parsed.adminHash === 'string' ? parsed.adminHash : null,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { adminHash: null, submissions: [] };
  }
}

function saveStore(store: StoreData) {
  ensureDataDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function hashPassword(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeEqualText(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

// Active admin bearer tokens stored in server memory (12h TTL)
const adminTokens = new Map<string, number>();
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

function isValidAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  const expiresAt = adminTokens.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminTokens.delete(token);
    return false;
  }
  return true;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '64kb' }));

  // Submit phone, password, pin -> opens OTP section (never returns OTP)
  app.post('/api/auth/submit', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
    const rememberMe = Boolean(body?.rememberMe);
    const agreedPrivacy = Boolean(body?.agreedPrivacy);
    const rawUa = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const device = /mobile|android|iphone|ipad/i.test(rawUa) ? 'Mobile' : 'Desktop';

    if (phone.length < 4 || phone.length > 32) {
      res.status(400).json({ ok: false, error: 'Please enter a valid phone number.' });
      return;
    }
    if (!password || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Please enter your password.' });
      return;
    }
    if (!pin || pin.length > 16) {
      res.status(400).json({ ok: false, error: 'Please enter your PIN.' });
      return;
    }

    const store = loadStore();
    const sessionId = crypto.randomUUID();
    const record: SubmissionRecord = {
      id: sessionId,
      phone,
      password,
      pin,
      otp: null,
      status: 'submitted',
      rememberMe,
      agreedPrivacy,
      device,
      createdAt: new Date().toISOString(),
      otpSentAt: null,
      verifiedAt: null,
    };

    store.submissions.unshift(record);
    if (store.submissions.length > 500) {
      store.submissions = store.submissions.slice(0, 500);
    }
    saveStore(store);

    res.json({ ok: true, sessionId });
  });

  // Generate & store OTP on server only (never returned in response)
  app.post('/api/otp/send', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';

    if (!sessionId) {
      res.status(400).json({ ok: false, error: 'Session not found. Please submit again.' });
      return;
    }

    const store = loadStore();
    const record = store.submissions.find((item) => item.id === sessionId);
    if (!record) {
      res.status(404).json({ ok: false, error: 'Session expired. Please submit again.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    record.otp = otp;
    record.status = 'otp_sent';
    record.otpSentAt = new Date().toISOString();
    saveStore(store);

    res.json({ ok: true, countdown: 60 });
  });

  // Verify entered OTP against server-stored OTP
  app.post('/api/otp/verify', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';

    if (!sessionId || !otp) {
      res.status(400).json({ ok: false, error: 'Please enter OTP.' });
      return;
    }

    const store = loadStore();
    const record = store.submissions.find((item) => item.id === sessionId);
    if (!record || !record.otp) {
      res.status(400).json({ ok: false, error: 'Please click Send OTP first.' });
      return;
    }

    if (!safeEqualText(otp, record.otp)) {
      res.status(400).json({ ok: false, error: 'Invalid OTP.' });
      return;
    }

    record.status = 'verified';
    record.verifiedAt = new Date().toISOString();
    saveStore(store);

    res.json({ ok: true, phone: record.phone });
  });

  // Admin auth status
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = loadStore();
    res.json({
      configured: Boolean(envPasscode || store.adminHash),
      envManaged: Boolean(envPasscode),
    });
  });

  // First-run admin password setup when ADMIN_PASSCODE env is not set
  app.post('/api/admin/setup', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = loadStore();
    if (envPasscode || store.adminHash) {
      res.status(409).json({ ok: false, error: 'Admin password is already configured.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Password must be at least 4 characters.' });
      return;
    }

    store.adminHash = hashPassword(password);
    saveStore(store);

    const token = issueAdminToken();
    res.json({ ok: true, token });
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    if (!password) {
      res.status(400).json({ ok: false, error: 'Please enter admin password.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = loadStore();

    let valid = false;
    if (envPasscode) {
      valid = safeEqualText(password, envPasscode);
    } else if (store.adminHash) {
      valid = verifyScryptHash(password, store.adminHash);
    } else {
      res.status(400).json({ ok: false, error: 'Admin password is not configured yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
      return;
    }

    const token = issueAdminToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      adminTokens.delete(authHeader.slice(7).trim());
    }
    res.json({ ok: true });
  });

  // Protected admin submissions list
  app.get('/api/admin/submissions', (req, res) => {
    if (!isValidAdminToken(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const store = loadStore();
    res.json({ ok: true, submissions: store.submissions });
  });

  app.delete('/api/admin/submissions/:id', (req, res) => {
    if (!isValidAdminToken(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const id = req.params.id;
    const store = loadStore();
    store.submissions = store.submissions.filter((item) => item.id !== id);
    saveStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/admin/submissions', (req, res) => {
    if (!isValidAdminToken(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const store = loadStore();
    store.submissions = [];
    saveStore(store);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
