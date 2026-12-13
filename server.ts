import express from 'express';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  MODEL_SCHEMA_SPEC,
  parseCsvToRecords,
  trainRandomForestModel,
  loadModelArtifact,
  deleteModelArtifact,
  predictWithTrainedModel
} from './server/mlTrainer';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const FIXED_ADMIN_EMAIL = 'admin@omar.com';
const ADMIN_EMAIL = FIXED_ADMIN_EMAIL;
const ALLOWED_ADMIN_EMAILS = new Set([FIXED_ADMIN_EMAIL]);
const FIXED_TEST_USER_EMAIL = 'test@omar.com';
const rawEnvTestEmail = (process.env.TEST_USER_EMAIL || '').trim().toLowerCase();
const TEST_USER_EMAIL = rawEnvTestEmail.includes('@') ? rawEnvTestEmail : FIXED_TEST_USER_EMAIL;

app.use(express.json({ limit: '15mb' }));

// Read Firebase public web apiKey for verifying Firebase Auth ID tokens (env first, local fallback)
function getFirebaseWebApiKey(): string | null {
  const envKey = (process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || '').trim();
  if (envKey) return envKey;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    return typeof cfg.apiKey === 'string' && cfg.apiKey ? cfg.apiKey : null;
  } catch {
    return null;
  }
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =========================================================================
// Unified Single-Admin Authentication & ML Admin Protection
// =========================================================================
const DATA_DIR = path.resolve(process.cwd(), 'data');
const CLAIMED_KEY_PATH = path.resolve(DATA_DIR, 'ml_admin_key.json');
const ADMIN_PASSWORD_PATH = path.resolve(DATA_DIR, 'admin_password.json');
const ADMIN_ROLES_PATH = path.resolve(DATA_DIR, 'admin_roles.json');
const DEMOTED_ADMINS_PATH = path.resolve(DATA_DIR, 'demoted_admins.json');
const SERVER_USERS_PATH = path.resolve(DATA_DIR, 'users_registry.json');
const DELETED_USERS_PATH = path.resolve(DATA_DIR, 'deleted_users.json');
const PRIMARY_ADMIN_FIREBASE_UID =
  (process.env.PRIMARY_ADMIN_FIREBASE_UID || '').trim() || 'Iilw69fCX9QEJxJc3wXf5vKUmBj2';
const OWNER_ADMIN_EMAIL =
  (process.env.OWNER_ADMIN_EMAIL || '').trim().toLowerCase() || 'oa6265623@gmail.com';

function assertInsideDataDir(targetPath: string) {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
}

// Read SESSION_SECRET from env or fall back to an ephemeral in-memory key (never written to disk)
const SESSION_SIGNING_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

interface ClaimedKeyStore {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface ServerUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  emailVerified: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  age?: number;
  height?: number;
  weight?: number;
  familyHistory?: boolean;
  physicalActivity?: 'sedentary' | 'light' | 'moderate' | 'active';
  smokingStatus?: 'never' | 'former' | 'current';
  preferredLanguage?: 'en' | 'ar';
  createdAt: string;
  updatedAt: string;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readPromotedAdmins(): string[] {
  try {
    assertInsideDataDir(ADMIN_ROLES_PATH);
    if (!fs.existsSync(ADMIN_ROLES_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(ADMIN_ROLES_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is string => typeof e === 'string' && e.includes('@'))
      .map(e => e.trim().toLowerCase());
  } catch {
    return [];
  }
}

function writePromotedAdmins(emails: string[]) {
  ensureDataDir();
  assertInsideDataDir(ADMIN_ROLES_PATH);
  const unique = Array.from(
    new Set(
      emails
        .map(e => e.trim().toLowerCase())
        .filter(e => e && e.includes('@'))
    )
  );
  fs.writeFileSync(ADMIN_ROLES_PATH, JSON.stringify(unique, null, 2), 'utf-8');
}

function readDemotedAdmins(): string[] {
  try {
    assertInsideDataDir(DEMOTED_ADMINS_PATH);
    if (!fs.existsSync(DEMOTED_ADMINS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(DEMOTED_ADMINS_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is string => typeof e === 'string' && e.includes('@'))
      .map(e => e.trim().toLowerCase())
      .filter(e => !ALLOWED_ADMIN_EMAILS.has(e));
  } catch {
    return [];
  }
}

function writeDemotedAdmins(emails: string[]) {
  ensureDataDir();
  assertInsideDataDir(DEMOTED_ADMINS_PATH);
  const unique = Array.from(
    new Set(
      emails
        .map(e => e.trim().toLowerCase())
        .filter(e => e && e.includes('@') && !ALLOWED_ADMIN_EMAILS.has(e))
    )
  );
  fs.writeFileSync(DEMOTED_ADMINS_PATH, JSON.stringify(unique, null, 2), 'utf-8');
}

function readDeletedUsers(): string[] {
  try {
    assertInsideDataDir(DELETED_USERS_PATH);
    if (!fs.existsSync(DELETED_USERS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(DELETED_USERS_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
      .map(e => e.trim().toLowerCase());
  } catch {
    return [];
  }
}

function writeDeletedUsers(entries: string[]) {
  ensureDataDir();
  assertInsideDataDir(DELETED_USERS_PATH);
  const unique = Array.from(
    new Set(
      entries
        .map(e => e.trim().toLowerCase())
        .filter(Boolean)
    )
  );
  fs.writeFileSync(DELETED_USERS_PATH, JSON.stringify(unique, null, 2), 'utf-8');
}

function isAuthorizedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (ALLOWED_ADMIN_EMAILS.has(normalized)) return true;
  if (readDeletedUsers().includes(normalized)) return false;
  if (readDemotedAdmins().includes(normalized)) return false;
  return readPromotedAdmins().includes(normalized);
}

function readServerUsers(): ServerUserRecord[] {
  try {
    assertInsideDataDir(SERVER_USERS_PATH);
    if (!fs.existsSync(SERVER_USERS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(SERVER_USERS_PATH, 'utf-8'));
    return Array.isArray(parsed) ? (parsed as ServerUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeServerUsers(users: ServerUserRecord[]) {
  ensureDataDir();
  assertInsideDataDir(SERVER_USERS_PATH);
  fs.writeFileSync(SERVER_USERS_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

function sanitizeUserRecord(u: ServerUserRecord) {
  const normalizedEmail = u.email.trim().toLowerCase();
  const effectiveRole: 'admin' | 'user' = isAuthorizedAdminEmail(normalizedEmail) ? 'admin' : 'user';
  return {
    id: u.id,
    name: u.name,
    email: normalizedEmail,
    role: effectiveRole,
    age: u.age ?? 30,
    height: u.height ?? 170,
    weight: u.weight ?? 70,
    familyHistory: Boolean(u.familyHistory),
    physicalActivity: u.physicalActivity ?? 'moderate',
    smokingStatus: u.smokingStatus ?? 'never',
    preferredLanguage: u.preferredLanguage ?? 'ar',
    emailVerified: Boolean(u.emailVerified),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt
  };
}

function hashPasswordScrypt(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordScrypt(password: string, salt?: string, hash?: string): boolean {
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function readClaimedKey(): ClaimedKeyStore | null {
  try {
    assertInsideDataDir(CLAIMED_KEY_PATH);
    if (!fs.existsSync(CLAIMED_KEY_PATH)) return null;
    return JSON.parse(fs.readFileSync(CLAIMED_KEY_PATH, 'utf-8')) as ClaimedKeyStore;
  } catch {
    return null;
  }
}

function readAdminPasswordStore(): ClaimedKeyStore | null {
  try {
    assertInsideDataDir(ADMIN_PASSWORD_PATH);
    if (!fs.existsSync(ADMIN_PASSWORD_PATH)) return null;
    return JSON.parse(fs.readFileSync(ADMIN_PASSWORD_PATH, 'utf-8')) as ClaimedKeyStore;
  } catch {
    return null;
  }
}

function verifySecretString(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyScryptKey(candidate: string, stored: ClaimedKeyStore): boolean {
  const derived = crypto.scryptSync(candidate, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signAdminSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: email.trim().toLowerCase(),
      role: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function signUserSessionToken(userId: string, email: string, role: 'user' | 'admin' = 'user'): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      sub: email.trim().toLowerCase(),
      role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyUserSessionToken(token: string): { uid?: string; sub: string; role: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_SECRET)
      .update(payload)
      .digest('base64url');
    if (!verifySecretString(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: string;
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      typeof decoded.sub === 'string' &&
      decoded.sub.includes('@') &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    ) {
      return {
        uid: typeof decoded.uid === 'string' ? decoded.uid : undefined,
        sub: decoded.sub.trim().toLowerCase(),
        role: decoded.role || 'user'
      };
    }
    return null;
  } catch {
    return null;
  }
}

function verifyAdminSessionToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_SECRET)
      .update(payload)
      .digest('base64url');
    if (!verifySecretString(sig, expectedSig)) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    return (
      decoded.role === 'admin' &&
      typeof decoded.sub === 'string' &&
      isAuthorizedAdminEmail(decoded.sub) &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

async function verifyFirebaseUserToken(
  idToken: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey || !idToken || idToken.length < 50) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user || typeof user.email !== 'string' || typeof user.localId !== 'string') return null;
    return {
      uid: user.localId,
      email: user.email.trim().toLowerCase(),
      emailVerified: Boolean(user.emailVerified)
    };
  } catch {
    return null;
  }
}

async function verifyFirebaseAdminToken(idToken: string): Promise<boolean> {
  const verified = await verifyFirebaseUserToken(idToken);
  if (!verified) return false;
  const deletedList = readDeletedUsers();
  if (deletedList.includes(verified.email) || deletedList.includes(verified.uid.toLowerCase())) {
    return false;
  }
  const cloudDeleted = await checkCloudFirestoreDocExists('deletedUsers', verified.uid, idToken);
  if (cloudDeleted) return false;

  if (verified.uid === PRIMARY_ADMIN_FIREBASE_UID || ALLOWED_ADMIN_EMAILS.has(verified.email)) {
    return true;
  }

  // 1. Authoritative Cloud Firestore /admins/{uid} document always grants admin
  const hasCloudAdminDoc = await checkCloudFirestoreDocExists('admins', verified.uid, idToken);
  if (hasCloudAdminDoc) return true;

  // 2. If user's Cloud Firestore profile explicitly has role === 'user', honor demotion
  const cloudProfile = await readCloudFirestoreUserProfile(verified.uid, idToken);
  if (cloudProfile && cloudProfile.role === 'user') {
    return false;
  }

  const isDemoted = readDemotedAdmins().includes(verified.email);
  if (!isDemoted && isAuthorizedAdminEmail(verified.email) && verified.emailVerified) {
    return true;
  }
  return false;
}

async function requireMlAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Check signed admin session token
  if (bearerToken && verifyAdminSessionToken(bearerToken)) {
    return next();
  }

  const envApiKey = (process.env.ML_ADMIN_API_KEY || '').trim();
  const candidateKey = apiKeyHeader || bearerToken;

  // 2. Check configured ML_ADMIN_API_KEY (always takes precedence over claimed key)
  if (envApiKey) {
    if (candidateKey && verifySecretString(candidateKey, envApiKey)) {
      return next();
    }
  } else {
    // 3. Check one-time claimed scrypt key hash if present
    const claimed = readClaimedKey();
    if (claimed && candidateKey && verifyScryptKey(candidateKey, claimed)) {
      return next();
    }
  }

  // 4. Check verified Firebase Admin ID token
  if (bearerToken && (await verifyFirebaseAdminToken(bearerToken))) {
    return next();
  }

  return res.status(401).json({
    success: false,
    error: 'غير مصرح. يرجى تسجيل الدخول بحساب الأدمن المعتمد أولاً.'
  });
}

// API: Check single-admin auth setup status
app.get('/api/admin/auth-status', (_req, res) => {
  const hasEnvPassword = Boolean((process.env.ADMIN_PASSWORD || '').trim());
  const hasClaimedPassword = Boolean(readAdminPasswordStore());
  res.json({
    success: true,
    adminEmail: ADMIN_EMAIL,
    hasEnvPassword,
    hasClaimedPassword,
    needsSetup: !hasEnvPassword && !hasClaimedPassword
  });
});

// API: Validate existing admin session token (used to keep admin signed in across page refreshes)
app.get('/api/admin/session', requireMlAdminAuth, (_req, res) => {
  res.json({
    success: true,
    valid: true
  });
});

// API: Exchange a verified Firebase ID token for an Admin session token if user is an authoritative Cloud/Server Admin
app.post('/api/admin/exchange-firebase-token', async (req, res) => {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const idToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return res.status(401).json({ success: false, isAdmin: false, error: 'Missing bearer token' });
  }
  const verified = await verifyFirebaseUserToken(idToken);
  if (!verified) {
    return res.status(401).json({ success: false, isAdmin: false, error: 'Invalid Firebase token' });
  }

  // Check if user was deleted in Cloud Firestore or server registry
  const cloudDeleted = await checkCloudFirestoreDocExists('deletedUsers', verified.uid, idToken);
  const serverDeleted = readDeletedUsers().includes(verified.email) || readDeletedUsers().includes(verified.uid.toLowerCase());
  if (cloudDeleted || serverDeleted) {
    return res.status(403).json({
      success: false,
      deleted: true,
      isAdmin: false,
      error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
    });
  }

  const isPermanentPrimaryAdmin =
    verified.uid === PRIMARY_ADMIN_FIREBASE_UID || ALLOWED_ADMIN_EMAILS.has(verified.email);

  if (isPermanentPrimaryAdmin) {
    return res.json({
      success: true,
      isAdmin: true,
      adminToken: signAdminSessionToken(verified.email)
    });
  }

  const isDemotedOnServer = readDemotedAdmins().includes(verified.email);
  const hasCloudAdminDoc = await checkCloudFirestoreDocExists('admins', verified.uid, idToken);
  const cloudProfile = !hasCloudAdminDoc
    ? await readCloudFirestoreUserProfile(verified.uid, idToken)
    : null;
  const isDemotedInCloud = !hasCloudAdminDoc && cloudProfile?.role === 'user';

  if (isDemotedInCloud) {
    // Synchronize server demotion list with authoritative Cloud Firestore demotion
    const demoted = readDemotedAdmins();
    if (!demoted.includes(verified.email)) {
      demoted.push(verified.email);
      writeDemotedAdmins(demoted);
    }
    writePromotedAdmins(readPromotedAdmins().filter(e => e !== verified.email));
    return res.json({
      success: true,
      isAdmin: false,
      adminToken: null
    });
  }

  const isCloudAdmin = hasCloudAdminDoc;
  const isServerAdmin = !isDemotedOnServer && isAuthorizedAdminEmail(verified.email);

  if (hasCloudAdminDoc && !isServerAdmin) {
    writeDemotedAdmins(readDemotedAdmins().filter(e => e !== verified.email));
    const promoted = readPromotedAdmins();
    promoted.push(verified.email);
    writePromotedAdmins(promoted);
  }

  if (isCloudAdmin || isServerAdmin) {
    return res.json({
      success: true,
      isAdmin: true,
      adminToken: signAdminSessionToken(verified.email)
    });
  }

  return res.json({
    success: true,
    isAdmin: false,
    adminToken: null
  });
});

// API: One-time first-run password setup for the sole Admin account
app.post('/api/admin/setup-password', (req, res) => {
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPass) {
    return res.status(409).json({
      success: false,
      error: 'كلمة مرور الأدمن مضبوطة بالفعل عبر إعدادات الخادم (ADMIN_PASSWORD).'
    });
  }
  if (readAdminPasswordStore()) {
    return res.status(409).json({
      success: false,
      error: 'تم تعيين كلمة مرور الأدمن مسبقاً. يرجى تسجيل الدخول بها.'
    });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (email !== ADMIN_EMAIL) {
    return res.status(403).json({
      success: false,
      error: `البريد الإلكتروني المصرّح له بالإدارة فقط هو: ${ADMIN_EMAIL}`
    });
  }
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      error: 'يجب أن تتكون كلمة مرور الأدمن من 8 أحرف على الأقل.'
    });
  }

  ensureDataDir();
  assertInsideDataDir(ADMIN_PASSWORD_PATH);

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  fs.writeFileSync(
    ADMIN_PASSWORD_PATH,
    JSON.stringify({ salt, hash, claimedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );

  const token = signAdminSessionToken(ADMIN_EMAIL);
  return res.json({
    success: true,
    token,
    admin: {
      id: 'admin_primary',
      email: ADMIN_EMAIL,
      name: 'مدير النظام',
      role: 'admin'
    }
  });
});

// API: Admin Login (Primary Admin OR Promoted Admin — checks both local roles and Cloud Firestore /admins/{uid})
app.post('/api/admin/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.'
    });
  }

  // Block deleted users immediately (applies to ALL accounts including admins)
  if (readDeletedUsers().includes(email)) {
    return res.status(403).json({
      success: false,
      deleted: true,
      error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
    });
  }

  // Primary Admin credential verification (only when still authorized as admin)
  if (ALLOWED_ADMIN_EMAILS.has(email)) {
    if (!isAuthorizedAdminEmail(email)) {
      return res.status(403).json({
        success: false,
        demoted: true,
        error: 'تم سحب صلاحيات الأدمن من هذا الحساب. يمكنك الدخول كحساب مستخدم عادي.'
      });
    }

    const envPass = (process.env.ADMIN_PASSWORD || '').trim().replace(/^['"]|['"]$/g, '');
    let dotEnvPass = '';
    try {
      const envPath = path.resolve(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        const parsedEnv = dotenv.parse(fs.readFileSync(envPath, 'utf-8'));
        dotEnvPass = (parsedEnv.ADMIN_PASSWORD || '').trim();
      }
    } catch {
      // Ignore local .env read errors
    }

    let isValid = false;

    if (envPass || dotEnvPass) {
      if (envPass && verifySecretString(password, envPass)) isValid = true;
      if (!isValid && dotEnvPass && verifySecretString(password, dotEnvPass)) isValid = true;
    } else {
      const stored = readAdminPasswordStore();
      if (!stored) {
        return res.status(428).json({
          success: false,
          needsSetup: true,
          error: 'لم يتم تعيين كلمة مرور الأدمن بعد. يرجى تعيينها لأول مرة.'
        });
      }
      isValid = verifyScryptKey(password, stored);
    }

    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'كلمة مرور الأدمن غير صحيحة.'
      });
    }

    const token = signAdminSessionToken(email);
    return res.json({
      success: true,
      token,
      admin: {
        id: PRIMARY_ADMIN_FIREBASE_UID,
        email,
        name: 'مدير النظام',
        role: 'admin'
      }
    });
  }

  // Promoted Test User Admin verification
  if (email === TEST_USER_EMAIL && isAuthorizedAdminEmail(email)) {
    const envPass = cleanEnvSecret(process.env.TEST_USER_PASSWORD);
    let dotEnvPass = '';
    try {
      const envPath = path.resolve(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        const parsedEnv = dotenv.parse(fs.readFileSync(envPath, 'utf-8'));
        dotEnvPass = cleanEnvSecret(parsedEnv.TEST_USER_PASSWORD);
      }
    } catch {
      // Ignore
    }
    const isValid =
      (Boolean(envPass) && verifySecretString(password, envPass)) ||
      (Boolean(dotEnvPass) && verifySecretString(password, dotEnvPass));
    if (!isValid) {
      return res.status(401).json({ success: false, error: 'كلمة المرور غير صحيحة.' });
    }
    const token = signAdminSessionToken(email);
    return res.json({
      success: true,
      token,
      admin: {
        id: 'usr_test_omar',
        email,
        name: 'عمر (حساب مستخدم)',
        role: 'admin'
      }
    });
  }

  // Promoted Registered User: check server registry OR Cloud Firebase Auth + Cloud Firestore /admins/{uid}
  const serverUsers = readServerUsers();
  const found = serverUsers.find(u => u.email.trim().toLowerCase() === email);
  if (found && isAuthorizedAdminEmail(email) && verifyPasswordScrypt(password, found.passwordSalt, found.passwordHash)) {
    const token = signAdminSessionToken(email);
    return res.json({
      success: true,
      token,
      admin: sanitizeUserRecord(found)
    });
  }

  // Cloud-first verification against Firebase Auth + Cloud Firestore /admins/{uid}
  const fbCheck = await verifyFirebasePasswordLogin(email, password);
  if (fbCheck.ok) {
    if (fbCheck.cloudIsDeleted) {
      return res.status(403).json({
        success: false,
        deleted: true,
        error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
      });
    }
    if (fbCheck.cloudIsAdmin || isAuthorizedAdminEmail(email)) {
      if (fbCheck.cloudIsAdmin && !readPromotedAdmins().includes(email)) {
        writePromotedAdmins([...readPromotedAdmins(), email]);
      }
      const token = signAdminSessionToken(email);
      const cp = fbCheck.cloudProfile;
      return res.json({
        success: true,
        token,
        admin: {
          id: fbCheck.localId || found?.id || `usr_${Date.now()}`,
          name: cp?.name || fbCheck.displayName || found?.name || email.split('@')[0],
          email,
          role: 'admin' as const
        }
      });
    }
    return res.status(403).json({
      success: false,
      error: 'هذا البريد غير مصرّح له بالدخول كأدمن.'
    });
  }

  if (!isAuthorizedAdminEmail(email)) {
    return res.status(403).json({
      success: false,
      error: 'هذا البريد غير مصرّح له بالدخول كأدمن.'
    });
  }

  return res.status(401).json({
    success: false,
    error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  });
});

// API: Admin - Get all server-visible users (always includes Primary Admin + Test Account + registered users)
app.get('/api/admin/users', requireMlAdminAuth, (_req, res) => {
  const promotedAdmins = readPromotedAdmins();
  const deletedUsers = readDeletedUsers();
  const deletedSet = new Set(deletedUsers);
  const serverUsers = readServerUsers()
    .filter(u => !deletedSet.has(u.email.trim().toLowerCase()) && !deletedSet.has(u.id.toLowerCase()))
    .map(sanitizeUserRecord);
  const now = new Date().toISOString();

  const fixedAccounts = [
    {
      id: PRIMARY_ADMIN_FIREBASE_UID,
      name: 'مدير النظام (الحساب الرئيسي)',
      email: FIXED_ADMIN_EMAIL,
      role: isAuthorizedAdminEmail(FIXED_ADMIN_EMAIL) ? ('admin' as const) : ('user' as const),
      age: 30,
      height: 175,
      weight: 75,
      familyHistory: false,
      physicalActivity: 'moderate' as const,
      smokingStatus: 'never' as const,
      preferredLanguage: 'ar' as const,
      emailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: now
    },
    {
      id: 'usr_test_omar',
      name: 'عمر (حساب اختبار ثابت)',
      email: TEST_USER_EMAIL,
      role: isAuthorizedAdminEmail(TEST_USER_EMAIL) ? ('admin' as const) : ('user' as const),
      age: 30,
      height: 175,
      weight: 76,
      familyHistory: false,
      physicalActivity: 'moderate' as const,
      smokingStatus: 'never' as const,
      preferredLanguage: 'ar' as const,
      emailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: now
    }
  ];

  const byEmail = new Map<string, ReturnType<typeof sanitizeUserRecord>>();
  for (const fixed of fixedAccounts) {
    if (!deletedSet.has(fixed.email) && !deletedSet.has(fixed.id.toLowerCase())) {
      byEmail.set(fixed.email, fixed);
    }
  }
  for (const u of serverUsers) {
    const existing = byEmail.get(u.email);
    if (!existing) {
      byEmail.set(u.email, u);
    } else if (u.name) {
      byEmail.set(u.email, { ...existing, name: u.name, role: u.role, updatedAt: u.updatedAt });
    }
  }

  res.json({
    success: true,
    primaryAdmin: FIXED_ADMIN_EMAIL,
    promotedAdmins,
    demotedAdmins: readDemotedAdmins(),
    deletedUsers,
    users: Array.from(byEmail.values())
  });
});

// API: Admin - Promote or Demote User Role (User <-> Admin)
app.post('/api/admin/users/role', requireMlAdminAuth, (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const role = req.body?.role === 'admin' ? 'admin' : req.body?.role === 'user' ? 'user' : null;
  const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';

  if (!email || !email.includes('@') || !role) {
    return res.status(400).json({
      success: false,
      error: 'يرجى تحديد البريد الإلكتروني والدور المطلوب (admin أو user).'
    });
  }

  if (role === 'user' && (ALLOWED_ADMIN_EMAILS.has(email) || userId === PRIMARY_ADMIN_FIREBASE_UID)) {
    return res.status(403).json({
      success: false,
      code: 'PRIMARY_ADMIN_LOCKED',
      error: 'حساب الأدمن الرئيسي (admin@omar.com) ثابت ومحمي ولا يمكن تنزيله إلى مستخدم عادي.'
    });
  }

  const promoted = readPromotedAdmins().filter(e => e !== email);
  const demoted = readDemotedAdmins().filter(e => e !== email);
  if (role === 'admin') {
    if (!ALLOWED_ADMIN_EMAILS.has(email)) {
      promoted.push(email);
    }
  } else {
    demoted.push(email);
  }
  writePromotedAdmins(promoted);
  writeDemotedAdmins(demoted);

  // Keep server users registry in sync (upsert metadata if user originated in Firestore)
  const serverUsers = readServerUsers();
  const idx = serverUsers.findIndex(u => u.email.trim().toLowerCase() === email);
  const now = new Date().toISOString();
  if (idx !== -1) {
    serverUsers[idx].role = role;
    if (userId && serverUsers[idx].id !== userId) {
      serverUsers[idx].id = userId;
    }
    serverUsers[idx].updatedAt = now;
    writeServerUsers(serverUsers);
  } else if (userId) {
    serverUsers.push({
      id: userId,
      name: name || email.split('@')[0],
      email,
      role,
      emailVerified: true,
      age: 30,
      height: 170,
      weight: 70,
      familyHistory: false,
      physicalActivity: 'moderate',
      smokingStatus: 'never',
      preferredLanguage: 'ar',
      createdAt: now,
      updatedAt: now
    });
    writeServerUsers(serverUsers);
  }

  return res.json({
    success: true,
    email,
    role,
    promotedAdmins: readPromotedAdmins(),
    demotedAdmins: readDemotedAdmins()
  });
});

// API: Admin - Edit a User's Display Name in server registry
app.patch('/api/admin/users/:emailOrId', requireMlAdminAuth, (req, res) => {
  const rawParam = decodeURIComponent(String(req.params.emailOrId || '')).trim().toLowerCase();
  const newName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
  const bodyEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const bodyId = typeof req.body?.id === 'string' ? req.body.id.trim() : '';

  if (!rawParam || !newName) {
    return res.status(400).json({
      success: false,
      error: 'يرجى إدخال اسم صالح للمستخدم.'
    });
  }

  const serverUsers = readServerUsers();
  const idx = serverUsers.findIndex(
    u =>
      u.id.toLowerCase() === rawParam ||
      u.email.trim().toLowerCase() === rawParam ||
      (bodyEmail && u.email.trim().toLowerCase() === bodyEmail)
  );
  const now = new Date().toISOString();

  if (idx !== -1) {
    serverUsers[idx].name = newName;
    serverUsers[idx].updatedAt = now;
    writeServerUsers(serverUsers);
    return res.json({ success: true, user: sanitizeUserRecord(serverUsers[idx]) });
  }

  const targetEmail = bodyEmail || (rawParam.includes('@') ? rawParam : '');
  if (targetEmail) {
    const created: ServerUserRecord = {
      id: bodyId || rawParam,
      name: newName,
      email: targetEmail,
      role: isAuthorizedAdminEmail(targetEmail) ? 'admin' : 'user',
      emailVerified: true,
      age: 30,
      height: 170,
      weight: 70,
      familyHistory: false,
      physicalActivity: 'moderate',
      smokingStatus: 'never',
      preferredLanguage: 'ar',
      createdAt: now,
      updatedAt: now
    };
    serverUsers.push(created);
    writeServerUsers(serverUsers);
    return res.json({ success: true, user: sanitizeUserRecord(created) });
  }

  return res.json({ success: true });
});

// API: Admin - Delete ANY User or Admin account from server registry + record permanent deletion block
app.delete('/api/admin/users/:emailOrId', requireMlAdminAuth, (req, res) => {
  const rawParam = decodeURIComponent(String(req.params.emailOrId || '')).trim().toLowerCase();
  const queryEmail = typeof req.query?.email === 'string' ? req.query.email.trim().toLowerCase() : '';

  if (!rawParam) {
    return res.status(400).json({
      success: false,
      error: 'يرجى تحديد الحساب المطلوب حذفه.'
    });
  }

  const serverUsers = readServerUsers();
  const target = serverUsers.find(
    u =>
      u.id.toLowerCase() === rawParam ||
      u.email.trim().toLowerCase() === rawParam ||
      (queryEmail && u.email.trim().toLowerCase() === queryEmail)
  );
  const filtered = serverUsers.filter(
    u =>
      u.id.toLowerCase() !== rawParam &&
      u.email.trim().toLowerCase() !== rawParam &&
      (!queryEmail || u.email.trim().toLowerCase() !== queryEmail)
  );
  const emailToRemove = target?.email?.trim().toLowerCase() || queryEmail || (rawParam.includes('@') ? rawParam : '');
  const uidToRemove = target?.id?.toLowerCase() || (!rawParam.includes('@') ? rawParam : '');

  if (
    ALLOWED_ADMIN_EMAILS.has(emailToRemove) ||
    uidToRemove === PRIMARY_ADMIN_FIREBASE_UID.toLowerCase()
  ) {
    return res.status(403).json({
      success: false,
      code: 'PRIMARY_ADMIN_LOCKED',
      error: 'حساب الأدمن الرئيسي (admin@omar.com) محمي ولا يمكن حذفه.'
    });
  }

  writeServerUsers(filtered);

  if (emailToRemove) {
    writePromotedAdmins(readPromotedAdmins().filter(e => e !== emailToRemove));
    activatedEmails.delete(emailToRemove);
  }

  // Record deletion on server so deleted accounts (including deleted admins) cannot silently log back in
  const deletedList = readDeletedUsers();
  if (emailToRemove) deletedList.push(emailToRemove);
  if (uidToRemove) deletedList.push(uidToRemove);
  writeDeletedUsers(deletedList);

  return res.json({ success: true, deletedEmail: emailToRemove || null, deletedId: uidToRemove || null });
});

// API: Register user record on server (stores scrypt hash + enables cross-device/promoted-admin auth)
app.post('/api/auth/register-record', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const id = typeof req.body?.id === 'string' && req.body.id.trim() ? req.body.id.trim() : `usr_${Date.now()}`;
  const preferredLanguage = req.body?.preferredLanguage === 'en' ? 'en' : 'ar';

  if (!name || !email || !email.includes('@') || password.length < 8) {
    return res.status(400).json({ success: false, error: 'بيانات التسجيل غير مكتملة أو كلمة المرور أقل من 8 أحرف.' });
  }
  if (email === FIXED_ADMIN_EMAIL || email === TEST_USER_EMAIL) {
    return res.status(409).json({ success: false, error: 'هذا البريد محجوز لحسابات النظام.' });
  }

  const users = readServerUsers();
  const existingIdx = users.findIndex(u => u.email.trim().toLowerCase() === email);
  // Security guard: NEVER overwrite an already-verified user account or its password hash
  if (existingIdx !== -1 && users[existingIdx].emailVerified) {
    return res.status(409).json({
      success: false,
      error: 'هذا البريد الإلكتروني مسجل ومفعّل بالفعل. يرجى تسجيل الدخول بدلاً من ذلك.'
    });
  }

  const { salt, hash } = hashPasswordScrypt(password);
  const now = new Date().toISOString();

  const record: ServerUserRecord = {
    id: existingIdx !== -1 ? users[existingIdx].id : id,
    name,
    email,
    role: isAuthorizedAdminEmail(email) ? 'admin' : 'user',
    emailVerified: false,
    passwordSalt: salt,
    passwordHash: hash,
    age: 30,
    height: 170,
    weight: 70,
    familyHistory: false,
    physicalActivity: 'moderate',
    smokingStatus: 'never',
    preferredLanguage,
    createdAt: existingIdx !== -1 ? users[existingIdx].createdAt : now,
    updatedAt: now
  };

  if (existingIdx !== -1) {
    users[existingIdx] = record;
  } else {
    users.push(record);
  }
  writeServerUsers(users);

  return res.json({ success: true, user: sanitizeUserRecord(record) });
});

// API: Server-side login for registered users (supports Firebase Auth + Firestore cloud sync, Supabase, promoted admins & activation link check)
app.post('/api/auth/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني وكلمة المرور مطلوبان.' });
  }

  if (readDeletedUsers().includes(email)) {
    return res.status(403).json({
      success: false,
      deleted: true,
      error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
    });
  }

  const users = readServerUsers();
  const idx = users.findIndex(u => u.email.trim().toLowerCase() === email);
  if (idx === -1) {
    // 1. Check Firebase Auth + Cloud Firestore (works seamlessly across stateless cloud deployments!)
    const fbCheck = await verifyFirebasePasswordLogin(email, password);
    if (fbCheck.ok && fbCheck.cloudIsDeleted) {
      return res.status(403).json({
        success: false,
        deleted: true,
        error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
      });
    }
    if (fbCheck.ok && (fbCheck.emailVerified || fbCheck.cloudVerified || activatedEmails.has(email))) {
      const now = new Date().toISOString();
      const { salt, hash } = hashPasswordScrypt(password);
      const cp = fbCheck.cloudProfile;
      const effectiveIsAdmin = isAuthorizedAdminEmail(email) || Boolean(fbCheck.cloudIsAdmin);
      if (fbCheck.cloudIsAdmin && !readPromotedAdmins().includes(email) && !ALLOWED_ADMIN_EMAILS.has(email)) {
        writePromotedAdmins([...readPromotedAdmins(), email]);
      }
      const bootstrapped: ServerUserRecord = {
        id: fbCheck.localId || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cp?.name || fbCheck.displayName || email.split('@')[0],
        email,
        role: effectiveIsAdmin ? 'admin' : 'user',
        emailVerified: true,
        passwordSalt: salt,
        passwordHash: hash,
        age: typeof cp?.age === 'number' ? cp.age : 30,
        height: typeof cp?.height === 'number' ? cp.height : 170,
        weight: typeof cp?.weight === 'number' ? cp.weight : 70,
        familyHistory: Boolean(cp?.familyHistory),
        physicalActivity: cp?.physicalActivity || 'moderate',
        smokingStatus: cp?.smokingStatus || 'never',
        preferredLanguage: cp?.preferredLanguage === 'en' ? 'en' : 'ar',
        createdAt: cp?.createdAt || now,
        updatedAt: now
      };
      users.push(bootstrapped);
      writeServerUsers(users);
      markEmailActivated(email);
      const sanitized = sanitizeUserRecord(bootstrapped);
      const adminToken = sanitized.role === 'admin' ? signAdminSessionToken(email) : null;
      const sessionToken = signUserSessionToken(sanitized.id, sanitized.email, sanitized.role);
      return res.json({ success: true, user: sanitized, adminToken, sessionToken });
    }
    if (fbCheck.ok && !fbCheck.emailVerified && !fbCheck.cloudVerified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'EMAIL_NOT_VERIFIED'
      });
    }

    // 2. Check Supabase Auth if configured
    if (isSupabaseEmailConfigured()) {
      const sbCheck = await verifySupabasePasswordLogin(email, password);
      if (sbCheck.ok && sbCheck.confirmed) {
        const now = new Date().toISOString();
        const { salt, hash } = hashPasswordScrypt(password);
        const bootstrapped: ServerUserRecord = {
          id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: sbCheck.name || email.split('@')[0],
          email,
          role: isAuthorizedAdminEmail(email) ? 'admin' : 'user',
          emailVerified: true,
          passwordSalt: salt,
          passwordHash: hash,
          age: 30,
          height: 170,
          weight: 70,
          familyHistory: false,
          physicalActivity: 'moderate',
          smokingStatus: 'never',
          preferredLanguage: 'ar',
          createdAt: now,
          updatedAt: now
        };
        users.push(bootstrapped);
        writeServerUsers(users);
        markEmailActivated(email);
        const sanitized = sanitizeUserRecord(bootstrapped);
        const adminToken = sanitized.role === 'admin' ? signAdminSessionToken(email) : null;
        return res.json({ success: true, user: sanitized, adminToken });
      }
      if (sbCheck.code === 'EMAIL_NOT_VERIFIED') {
        return res.status(403).json({
          success: false,
          code: 'EMAIL_NOT_VERIFIED',
          error: 'EMAIL_NOT_VERIFIED'
        });
      }
    }
    return res.status(404).json({ success: false, notFoundOnServer: true });
  }

  const record = users[idx];
  if (!verifyPasswordScrypt(password, record.passwordSalt, record.passwordHash)) {
    return res.status(401).json({ success: false, error: 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.' });
  }

  if (!record.emailVerified && activatedEmails.has(email)) {
    record.emailVerified = true;
    record.updatedAt = new Date().toISOString();
    users[idx] = record;
    writeServerUsers(users);
  }

  // Verify email activation directly against Firebase Auth if user clicked Firebase verification link
  if (!record.emailVerified) {
    const fbCheck = await verifyFirebasePasswordLogin(email, password);
    if (fbCheck.ok && fbCheck.emailVerified) {
      record.emailVerified = true;
      record.updatedAt = new Date().toISOString();
      users[idx] = record;
      writeServerUsers(users);
      markEmailActivated(email);
    }
  }

  // If still unverified and Supabase is configured, verify confirmation directly with Supabase Auth
  if (!record.emailVerified && isSupabaseEmailConfigured()) {
    const sbCheck = await verifySupabasePasswordLogin(email, password);
    if (sbCheck.ok && sbCheck.confirmed) {
      record.emailVerified = true;
      record.updatedAt = new Date().toISOString();
      users[idx] = record;
      writeServerUsers(users);
      markEmailActivated(email);
    }
  }

  if (!record.emailVerified) {
    return res.status(403).json({
      success: false,
      code: 'EMAIL_NOT_VERIFIED',
      error: 'EMAIL_NOT_VERIFIED'
    });
  }

  const sanitized = sanitizeUserRecord(record);
  const adminToken = sanitized.role === 'admin' ? signAdminSessionToken(email) : null;
  const sessionToken = signUserSessionToken(sanitized.id, sanitized.email, sanitized.role);

  return res.json({
    success: true,
    user: sanitized,
    adminToken,
    sessionToken
  });
});

// API: Sync profile / email / password updates to server registry (strictly authenticated to owner or admin)
app.post('/api/auth/sync-profile', async (req, res) => {
  const oldEmail = typeof req.body?.oldEmail === 'string' ? req.body.oldEmail.trim().toLowerCase() : '';
  const newEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : oldEmail;
  if (!oldEmail || !oldEmail.includes('@')) {
    return res.status(400).json({ success: false, error: 'Invalid email' });
  }

  // Enforce strict caller authentication & ownership verification
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken) {
    return res.status(401).json({ success: false, error: 'غير مصرح. يرجى تسجيل الدخول أولاً.' });
  }

  let authorizedEmail: string | null = null;
  let isAdminCaller = false;
  let verifiedViaFirebase = false;

  if (verifyAdminSessionToken(bearerToken)) {
    isAdminCaller = true;
  } else {
    const userSession = verifyUserSessionToken(bearerToken);
    if (userSession) {
      authorizedEmail = userSession.sub;
    } else {
      const fbVerified = await verifyFirebaseUserToken(bearerToken);
      if (fbVerified) {
        authorizedEmail = fbVerified.email;
        verifiedViaFirebase = true;
        if (isAuthorizedAdminEmail(fbVerified.email) && fbVerified.emailVerified) {
          isAdminCaller = true;
        }
      }
    }
  }

  if (!isAdminCaller && authorizedEmail !== oldEmail) {
    return res.status(403).json({
      success: false,
      error: 'غير مصرح بتعديل بيانات مستخدم آخر.'
    });
  }

  const users = readServerUsers();
  const idx = users.findIndex(u => u.email.trim().toLowerCase() === oldEmail);
  if (idx === -1) {
    return res.json({ success: true, synced: false });
  }

  if (newEmail && newEmail !== oldEmail) {
    if (newEmail === FIXED_ADMIN_EMAIL || users.some((u, i) => i !== idx && u.email.trim().toLowerCase() === newEmail)) {
      return res.status(409).json({ success: false, error: 'هذا البريد الإلكتروني مستخدم بالفعل لحساب آخر.' });
    }
    const promoted = readPromotedAdmins();
    if (promoted.includes(oldEmail)) {
      writePromotedAdmins(promoted.map(e => (e === oldEmail ? newEmail : e)));
    }
    users[idx].email = newEmail;
  }

  if (typeof req.body?.name === 'string' && req.body.name.trim()) users[idx].name = req.body.name.trim().slice(0, 100);
  if (typeof req.body?.age === 'number' && Number.isFinite(req.body.age) && req.body.age >= 0) users[idx].age = req.body.age;
  if (typeof req.body?.height === 'number' && Number.isFinite(req.body.height) && req.body.height >= 0) users[idx].height = req.body.height;
  if (typeof req.body?.weight === 'number' && Number.isFinite(req.body.weight) && req.body.weight >= 0) users[idx].weight = req.body.weight;
  if (typeof req.body?.familyHistory === 'boolean') users[idx].familyHistory = req.body.familyHistory;
  if (typeof req.body?.physicalActivity === 'string') users[idx].physicalActivity = req.body.physicalActivity as any;
  if (typeof req.body?.smokingStatus === 'string') users[idx].smokingStatus = req.body.smokingStatus as any;
  if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 8) {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    if (!isAdminCaller && !verifiedViaFirebase) {
      if (!verifyPasswordScrypt(currentPassword, users[idx].passwordSalt, users[idx].passwordHash)) {
        return res.status(401).json({ success: false, error: 'كلمة المرور الحالية غير صحيحة.' });
      }
    }
    const { salt, hash } = hashPasswordScrypt(req.body.newPassword);
    users[idx].passwordSalt = salt;
    users[idx].passwordHash = hash;
  }
  users[idx].updatedAt = new Date().toISOString();
  writeServerUsers(users);

  const sanitized = sanitizeUserRecord(users[idx]);
  const nextToken = signUserSessionToken(sanitized.id, sanitized.email, sanitized.role);
  return res.json({ success: true, synced: true, user: sanitized, sessionToken: nextToken });
});

// API: Confirm password reset with server-issued 6-digit reset code
app.post('/api/auth/reset-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? cleanDigits(req.body.code) : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!email || !code || newPassword.length < 8) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال البريد والرمز وكلمة مرور لا تقل عن 8 أحرف.' });
  }

  const entry = resetStore.get(email);
  if (!entry || entry.code !== code || entry.expiresAt <= Date.now()) {
    return res.status(400).json({ success: false, error: 'رمز إعادة التعيين غير صحيح أو انتهت صلاحيته.' });
  }
  resetStore.delete(email);

  const users = readServerUsers();
  const idx = users.findIndex(u => u.email.trim().toLowerCase() === email);
  if (idx !== -1) {
    const { salt, hash } = hashPasswordScrypt(newPassword);
    users[idx].passwordSalt = salt;
    users[idx].passwordHash = hash;
    users[idx].updatedAt = new Date().toISOString();
    writeServerUsers(users);
  }
  return res.json({ success: true });
});

// API: Fixed Test Patient Login (Server-verified against TEST_USER_PASSWORD env; honors Admin promotion!)
app.post('/api/auth/test-user-login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const envPass = cleanEnvSecret(process.env.TEST_USER_PASSWORD);
  let dotEnvPass = '';
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const parsedEnv = dotenv.parse(fs.readFileSync(envPath, 'utf-8'));
      dotEnvPass = cleanEnvSecret(parsedEnv.TEST_USER_PASSWORD);
    }
  } catch {
    // Ignore local .env read errors
  }

  if (readDeletedUsers().includes(email) || readDeletedUsers().includes('usr_test_omar')) {
    return res.status(403).json({
      success: false,
      deleted: true,
      error: 'تم حذف هذا الحساب من قِبل إدارة النظام.'
    });
  }

  if ((!envPass && !dotEnvPass) || email !== TEST_USER_EMAIL) {
    return res.status(401).json({
      success: false,
      error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
    });
  }

  const isValid =
    (Boolean(envPass) && verifySecretString(password, envPass)) ||
    (Boolean(dotEnvPass) && verifySecretString(password, dotEnvPass));

  if (!isValid) {
    return res.status(401).json({
      success: false,
      error: 'كلمة المرور غير صحيحة.'
    });
  }

  const promotedAsAdmin = isAuthorizedAdminEmail(TEST_USER_EMAIL);
  const role: 'admin' | 'user' = promotedAsAdmin ? 'admin' : 'user';
  const now = new Date().toISOString();
  return res.json({
    success: true,
    adminToken: promotedAsAdmin ? signAdminSessionToken(TEST_USER_EMAIL) : null,
    sessionToken: signUserSessionToken('usr_test_omar', TEST_USER_EMAIL, role),
    user: {
      id: 'usr_test_omar',
      name: 'عمر (حساب اختبار ثابت)',
      email: TEST_USER_EMAIL,
      role,
      age: 30,
      height: 175,
      weight: 76,
      familyHistory: false,
      physicalActivity: 'moderate',
      smokingStatus: 'never',
      preferredLanguage: 'ar',
      emailVerified: true,
      createdAt: now,
      updatedAt: now
    }
  });
});

// =========================================================================
// Email Delivery Engine: Firebase Auth Email + Supabase + Resend + Gmail SMTP
// =========================================================================
function cleanEnvSecret(raw?: string): string {
  return (raw || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function getFirebaseProjectId(): string | null {
  const envProjectId = (process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '').trim();
  if (envProjectId) return envProjectId;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    return typeof cfg.projectId === 'string' && cfg.projectId ? cfg.projectId : null;
  } catch {
    return null;
  }
}

async function checkFirebaseEmailAuthEnabled(): Promise<{ enabled: boolean; projectId: string | null }> {
  const apiKey = getFirebaseWebApiKey();
  const projectId = getFirebaseProjectId();
  if (!apiKey) return { enabled: false, projectId };
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'probe_status_check@example.invalid',
          password: 'ProbePassword123!',
          returnSecureToken: true
        })
      }
    );
    const data = await res.json().catch(() => ({}));
    const msg = String(data?.error?.message || '');
    const disabled = msg.includes('PASSWORD_LOGIN_DISABLED') || msg.includes('OPERATION_NOT_ALLOWED');
    return { enabled: !disabled, projectId };
  } catch {
    return { enabled: false, projectId };
  }
}

const firebasePendingTokens = new Map<string, { idToken: string; expiresAt: number }>();

async function checkFirebasePendingEmailVerified(email: string): Promise<boolean> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return false;
  const entry = firebasePendingTokens.get(email.trim().toLowerCase());
  if (!entry || entry.expiresAt < Date.now()) {
    if (entry) firebasePendingTokens.delete(email.trim().toLowerCase());
    return false;
  }
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: entry.idToken })
      }
    );
    const lookupData = await lookupRes.json().catch(() => ({}));
    if (lookupData?.users?.[0]?.emailVerified) {
      firebasePendingTokens.delete(email.trim().toLowerCase());
      markEmailActivated(email);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function sendFirebaseVerificationEmail(params: {
  email: string;
  password?: string;
  name?: string;
  continueUrl: string;
}): Promise<{ ok: boolean; disabled?: boolean; alreadyVerified?: boolean; error?: string; status?: number }> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return { ok: false, disabled: true };

  const normalizedEmail = params.email.trim().toLowerCase();
  const safePassword =
    typeof params.password === 'string' && params.password.length >= 8
      ? params.password
      : `${crypto.randomBytes(12).toString('hex')}Aa1!`;

  let idToken = '';

  // 1. Try creating user in Firebase Auth
  const signUpRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedEmail,
        password: safePassword,
        returnSecureToken: true
      })
    }
  );
  const signUpData = await signUpRes.json().catch(() => ({}));

  if (signUpRes.ok && signUpData.idToken) {
    idToken = signUpData.idToken;
    if (params.name) {
      await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken, displayName: params.name, returnSecureToken: false })
        }
      ).catch(() => {});
    }
  } else {
    const errMsg = String(signUpData?.error?.message || '');
    if (errMsg.includes('OPERATION_NOT_ALLOWED') || errMsg.includes('PASSWORD_LOGIN_DISABLED')) {
      return { ok: false, disabled: true };
    }
    if (errMsg.includes('EMAIL_EXISTS')) {
      const signInRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: normalizedEmail,
            password: safePassword,
            returnSecureToken: true
          })
        }
      );
      const signInData = await signInRes.json().catch(() => ({}));
      if (signInRes.ok && signInData.idToken) {
        idToken = signInData.idToken;
        // Check if already verified in Firebase
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken })
          }
        );
        const lookupData = await lookupRes.json().catch(() => ({}));
        if (lookupData?.users?.[0]?.emailVerified) {
          markEmailActivated(normalizedEmail);
          return { ok: true, alreadyVerified: true };
        }
      } else {
        return {
          ok: false,
          status: 409,
          error: 'هذا البريد الإلكتروني مسجل بالفعل في Firebase. يرجى تسجيل الدخول أو استعادة كلمة المرور.'
        };
      }
    } else {
      return {
        ok: false,
        status: signUpRes.status || 400,
        error: errMsg || 'تعذر إنشاء الحساب في Firebase Auth.'
      };
    }
  }

  // Cache idToken for live activation-status polling (valid up to 55 minutes)
  if (idToken) {
    firebasePendingTokens.set(normalizedEmail, {
      idToken,
      expiresAt: Date.now() + 55 * 60 * 1000
    });
  }

  // 2. Send Firebase Verification Email (retry without continueUrl if preview domain is not yet whitelisted)
  const sendOob = async (includeContinueUrl: boolean) => {
    const payload: Record<string, string> = {
      requestType: 'VERIFY_EMAIL',
      idToken
    };
    if (includeContinueUrl && params.continueUrl) {
      payload.continueUrl = params.continueUrl;
    }
    const r = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );
    const d = await r.json().catch(() => ({}));
    return { res: r, data: d };
  };

  let { res: oobRes, data: oobData } = await sendOob(true);
  if (!oobRes.ok) {
    const firstErr = String(oobData?.error?.message || '');
    if (
      firstErr.includes('UNAUTHORIZED_CONTINUE_URI') ||
      firstErr.includes('INVALID_CONTINUE_URI') ||
      firstErr.includes('DOMAIN_NOT_WHITELISTED')
    ) {
      ({ res: oobRes, data: oobData } = await sendOob(false));
    }
  }

  if (oobRes.ok) {
    return { ok: true };
  }
  const oobErr = String(oobData?.error?.message || '');
  if (oobErr.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return {
      ok: false,
      status: 429,
      error: 'تم إرسال عدة رسائل تفعيل لهذا البريد مؤخراً. يرجى الانتظار دقيقة ثم إعادة المحاولة.'
    };
  }
  return {
    ok: false,
    status: oobRes.status || 502,
    error: oobErr || 'تعذر إرسال رسالة التفعيل عبر Firebase Auth.'
  };
}

function getFirebaseFirestoreDatabaseId(): string {
  const envDbId = (process.env.VITE_FIREBASE_DATABASE_ID || process.env.FIREBASE_DATABASE_ID || '').trim();
  if (envDbId) return envDbId;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return '(default)';
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    return typeof cfg.firestoreDatabaseId === 'string' && cfg.firestoreDatabaseId
      ? cfg.firestoreDatabaseId
      : '(default)';
  } catch {
    return '(default)';
  }
}

async function checkCloudFirestoreDocExists(
  collectionName: 'admins' | 'deletedUsers',
  uid: string,
  idToken: string
): Promise<boolean> {
  const projectId = getFirebaseProjectId();
  const dbId = getFirebaseFirestoreDatabaseId();
  if (!projectId || !uid || !idToken) return false;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/${collectionName}/${encodeURIComponent(uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function readCloudFirestoreUserProfile(
  uid: string,
  idToken: string
): Promise<Partial<ServerUserRecord> | null> {
  const projectId = getFirebaseProjectId();
  const dbId = getFirebaseFirestoreDatabaseId();
  if (!projectId || !uid || !idToken) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (!res.ok) return null;
    const doc = await res.json();
    const f = doc?.fields;
    if (!f) return null;
    const readStr = (field: any) => (typeof field?.stringValue === 'string' ? field.stringValue : undefined);
    const readNum = (field: any) =>
      field?.integerValue !== undefined
        ? Number(field.integerValue)
        : field?.doubleValue !== undefined
          ? Number(field.doubleValue)
          : undefined;
    const readBool = (field: any) => (typeof field?.booleanValue === 'boolean' ? field.booleanValue : undefined);
    return {
      name: readStr(f.name),
      email: readStr(f.email),
      role: readStr(f.role) === 'admin' ? 'admin' : 'user',
      emailVerified: readBool(f.emailVerified),
      age: readNum(f.age),
      height: readNum(f.height),
      weight: readNum(f.weight),
      familyHistory: readBool(f.familyHistory),
      physicalActivity: readStr(f.physicalActivity) as any,
      smokingStatus: readStr(f.smokingStatus) as any,
      preferredLanguage: readStr(f.preferredLanguage) as any,
      createdAt: readStr(f.createdAt)
    };
  } catch {
    return null;
  }
}

async function verifyFirebasePasswordLogin(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  emailVerified: boolean;
  cloudVerified?: boolean;
  cloudIsAdmin?: boolean;
  cloudIsDeleted?: boolean;
  cloudProfile?: Partial<ServerUserRecord> | null;
  localId?: string;
  displayName?: string;
}> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return { ok: false, emailVerified: false };
  try {
    const signInRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          returnSecureToken: true
        })
      }
    );
    const signInData = await signInRes.json().catch(() => ({}));
    if (!signInRes.ok || !signInData.idToken) {
      return { ok: false, emailVerified: false };
    }
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: signInData.idToken })
      }
    );
    const lookupData = await lookupRes.json().catch(() => ({}));
    const fbUser = lookupData?.users?.[0];
    const uid = fbUser?.localId || signInData.localId;
    const [cloudProfile, cloudIsAdmin, cloudIsDeleted] = uid
      ? await Promise.all([
          readCloudFirestoreUserProfile(uid, signInData.idToken),
          checkCloudFirestoreDocExists('admins', uid, signInData.idToken),
          checkCloudFirestoreDocExists('deletedUsers', uid, signInData.idToken)
        ])
      : [null, false, false];
    const cloudVerified = Boolean(cloudProfile?.emailVerified);
    return {
      ok: true,
      emailVerified: Boolean(fbUser?.emailVerified),
      cloudVerified,
      cloudIsAdmin: Boolean(cloudIsAdmin || uid === PRIMARY_ADMIN_FIREBASE_UID),
      cloudIsDeleted: Boolean(cloudIsDeleted),
      cloudProfile,
      localId: uid,
      displayName: fbUser?.displayName || signInData.displayName
    };
  } catch {
    return { ok: false, emailVerified: false };
  }
}

async function sendFirebasePasswordResetEmail(
  email: string,
  continueUrl: string
): Promise<{ ok: boolean; disabled?: boolean; error?: string }> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return { ok: false, disabled: true };
  try {
    const sendReset = async (includeContinueUrl: boolean) => {
      const payload: Record<string, string> = {
        requestType: 'PASSWORD_RESET',
        email: email.trim().toLowerCase()
      };
      if (includeContinueUrl && continueUrl) {
        payload.continueUrl = continueUrl;
      }
      const r = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );
      const d = await r.json().catch(() => ({}));
      return { res: r, data: d };
    };

    let { res, data } = await sendReset(true);
    if (!res.ok) {
      const firstMsg = String(data?.error?.message || '');
      if (
        firstMsg.includes('UNAUTHORIZED_CONTINUE_URI') ||
        firstMsg.includes('INVALID_CONTINUE_URI') ||
        firstMsg.includes('DOMAIN_NOT_WHITELISTED')
      ) {
        ({ res, data } = await sendReset(false));
      }
    }
    if (res.ok) return { ok: true };
    const msg = String(data?.error?.message || '');
    if (msg.includes('OPERATION_NOT_ALLOWED') || msg.includes('PASSWORD_LOGIN_DISABLED')) {
      return { ok: false, disabled: true };
    }
    return { ok: false, error: msg || 'تعذر إرسال رابط استعادة كلمة المرور عبر Firebase.' };
  } catch (err: any) {
    return { ok: false, error: err?.message };
  }
}

const SUPABASE_URL_ENV_KEYS = [
  'SUPABASE_URL',
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'PUBLIC_SUPABASE_URL'
] as const;

const SUPABASE_ANON_ENV_KEYS = [
  'SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_KEY'
] as const;

const SUPABASE_SERVICE_ENV_KEYS = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY'
] as const;

function resolveSupabaseConfig() {
  let url = '';
  let urlKey: string | null = null;
  for (const key of SUPABASE_URL_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]).replace(/\/+$/, '');
    if (val && /^https?:\/\//i.test(val)) {
      url = val;
      urlKey = key;
      break;
    }
  }

  let anonKey = '';
  let anonKeyName: string | null = null;
  for (const key of SUPABASE_ANON_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]);
    if (val) {
      anonKey = val;
      anonKeyName = key;
      break;
    }
  }

  let serviceRoleKey = '';
  for (const key of SUPABASE_SERVICE_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]);
    if (val) {
      serviceRoleKey = val;
      break;
    }
  }

  const emailFunctionUrl = cleanEnvSecret(process.env.SUPABASE_EMAIL_FUNCTION_URL);
  const resendApiKey = cleanEnvSecret(process.env.RESEND_API_KEY);

  return {
    url,
    anonKey,
    serviceRoleKey,
    emailFunctionUrl,
    resendApiKey,
    urlKey,
    anonKeyName,
    configured: Boolean(url && anonKey)
  };
}

function isSupabaseEmailConfigured(): boolean {
  return resolveSupabaseConfig().configured;
}

async function supabaseAuthFetch(
  endpointPath: string,
  options: {
    method?: string;
    body?: Record<string, unknown>;
    bearerToken?: string;
    useServiceRole?: boolean;
  } = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  const cfg = resolveSupabaseConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, data: { message: 'Supabase not configured' } };
  }

  const apiKey = options.useServiceRole && cfg.serviceRoleKey ? cfg.serviceRoleKey : cfg.anonKey;
  const authHeader = options.bearerToken
    ? `Bearer ${options.bearerToken}`
    : `Bearer ${apiKey}`;

  const res = await fetch(`${cfg.url}${endpointPath}`, {
    method: options.method || 'GET',
    headers: {
      apikey: apiKey,
      Authorization: authHeader,
      'Content-Type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

async function verifySupabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  const cfg = resolveSupabaseConfig();
  if (!cfg.configured) {
    return { ok: false, error: 'SUPABASE_URL و SUPABASE_ANON_KEY غير مضبوطين بعد في Settings → Secrets.' };
  }
  try {
    const res = await supabaseAuthFetch('/auth/v1/settings');
    if (res.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      error: res.data?.msg || res.data?.message || `تعذر التحقق من Supabase Auth (HTTP ${res.status}).`
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'تعذر الاتصال بخادم Supabase.' };
  }
}

async function sendSupabaseSignupEmail(params: {
  email: string;
  password?: string;
  name?: string;
  redirectTo: string;
  forceResend?: boolean;
}): Promise<{ ok: boolean; autoConfirmed?: boolean; error?: string; status?: number }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const safePassword =
    typeof params.password === 'string' && params.password.length >= 8
      ? params.password
      : `${crypto.randomBytes(12).toString('hex')}Aa1!`;

  if (!params.forceResend) {
    const signupRes = await supabaseAuthFetch(
      `/auth/v1/signup?redirect_to=${encodeURIComponent(params.redirectTo)}`,
      {
        method: 'POST',
        body: {
          email: normalizedEmail,
          password: safePassword,
          data: { name: params.name || 'المستخدم' }
        }
      }
    );

    if (signupRes.ok) {
      const userObj = signupRes.data?.user || signupRes.data;
      const identities = userObj?.identities;
      const alreadyExistsObfuscated = Array.isArray(identities) && identities.length === 0;
      const isConfirmed = Boolean(signupRes.data?.access_token || userObj?.email_confirmed_at);

      if (isConfirmed) {
        markEmailActivated(normalizedEmail);
        return { ok: true, autoConfirmed: true };
      }

      if (!alreadyExistsObfuscated) {
        return { ok: true, autoConfirmed: false };
      }
      // Existing unconfirmed user -> fall through to resend confirmation email
    } else {
      const msg = String(signupRes.data?.msg || signupRes.data?.message || signupRes.data?.error_description || '');
      const code = String(signupRes.data?.error_code || '');
      if (signupRes.status === 429 || code === 'over_email_send_rate_limit' || /rate limit/i.test(msg)) {
        return {
          ok: false,
          status: 429,
          error: 'تم تجاوز حد الإرسال المؤقت في Supabase. يرجى الانتظار دقيقة ثم إعادة المحاولة.'
        };
      }
      if (!/already registered|user_already_exists/i.test(msg + ' ' + code)) {
        return {
          ok: false,
          status: signupRes.status || 502,
          error: msg || 'تعذر إرسال رسالة التفعيل عبر Supabase Auth.'
        };
      }
    }
  }

  // Resend signup confirmation link via Supabase
  const resendRes = await supabaseAuthFetch(
    `/auth/v1/resend?redirect_to=${encodeURIComponent(params.redirectTo)}`,
    {
      method: 'POST',
      body: {
        type: 'signup',
        email: normalizedEmail,
        options: { emailRedirectTo: params.redirectTo }
      }
    }
  );

  if (resendRes.ok) {
    return { ok: true, autoConfirmed: false };
  }

  const resendMsg = String(resendRes.data?.msg || resendRes.data?.message || resendRes.data?.error_description || '');
  if (resendRes.status === 429 || /rate limit/i.test(resendMsg)) {
    return {
      ok: false,
      status: 429,
      error: 'تم تجاوز حد الإرسال المؤقت في Supabase. يرجى الانتظار دقيقة ثم إعادة المحاولة.'
    };
  }
  return {
    ok: false,
    status: resendRes.status || 502,
    error: resendMsg || 'تعذر إعادة إرسال رابط التفعيل عبر Supabase.'
  };
}

async function verifySupabasePasswordLogin(
  email: string,
  password: string
): Promise<{ ok: boolean; confirmed: boolean; name?: string; code?: string }> {
  try {
    const res = await supabaseAuthFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), password }
    });
    if (res.ok && res.data?.access_token) {
      const metaName = res.data?.user?.user_metadata?.name;
      return {
        ok: true,
        confirmed: true,
        name: typeof metaName === 'string' ? metaName : undefined
      };
    }
    const rawMsg = String(res.data?.error_description || res.data?.msg || res.data?.error_code || '');
    if (/email_not_confirmed|email not confirmed/i.test(rawMsg)) {
      return { ok: false, confirmed: false, code: 'EMAIL_NOT_VERIFIED' };
    }
    return { ok: false, confirmed: false };
  } catch {
    return { ok: false, confirmed: false };
  }
}

async function verifySupabaseAccessToken(accessToken: string): Promise<{ ok: boolean; email?: string }> {
  try {
    const res = await supabaseAuthFetch('/auth/v1/user', {
      method: 'GET',
      bearerToken: accessToken
    });
    const verifiedEmail = typeof res.data?.email === 'string' ? res.data.email.trim().toLowerCase() : '';
    if (res.ok && verifiedEmail) {
      markEmailActivated(verifiedEmail);
      return { ok: true, email: verifiedEmail };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

async function verifySupabaseOtp(email: string, code: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  for (const type of ['signup', 'email'] as const) {
    try {
      const res = await supabaseAuthFetch('/auth/v1/verify', {
        method: 'POST',
        body: { email: normalizedEmail, token: code, type }
      });
      if (res.ok) {
        markEmailActivated(normalizedEmail);
        return true;
      }
    } catch {
      // Try next type
    }
  }
  return false;
}

async function checkSupabaseAdminEmailConfirmed(email: string): Promise<boolean> {
  const cfg = resolveSupabaseConfig();
  if (!cfg.configured || !cfg.serviceRoleKey) return false;
  try {
    const res = await supabaseAuthFetch(
      `/auth/v1/admin/users?filter=${encodeURIComponent(email.trim().toLowerCase())}`,
      { method: 'GET', useServiceRole: true }
    );
    const list = Array.isArray(res.data?.users) ? res.data.users : [];
    const matched = list.find(
      (u: any) => typeof u?.email === 'string' && u.email.trim().toLowerCase() === email.trim().toLowerCase()
    );
    if (matched?.email_confirmed_at || matched?.confirmed_at) {
      markEmailActivated(email);
      return true;
    }
  } catch {
    // Ignore optional service role lookup failures
  }
  return false;
}

async function sendSupabaseRecoveryEmail(email: string, redirectTo: string): Promise<{ ok: boolean; error?: string; status?: number }> {
  const res = await supabaseAuthFetch(
    `/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: 'POST',
      body: { email: email.trim().toLowerCase() }
    }
  );
  if (res.ok) return { ok: true };
  const msg = String(res.data?.msg || res.data?.message || res.data?.error_description || '');
  return {
    ok: false,
    status: res.status || 502,
    error: msg || 'تعذر إرسال رابط استعادة كلمة المرور عبر Supabase.'
  };
}

async function sendSupabaseOtpTestEmail(email: string, redirectTo: string): Promise<{ ok: boolean; error?: string; status?: number }> {
  const res = await supabaseAuthFetch(
    `/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
        create_user: true
      }
    }
  );
  if (res.ok) return { ok: true };
  const msg = String(res.data?.msg || res.data?.message || res.data?.error_description || '');
  return {
    ok: false,
    status: res.status || 502,
    error: msg || 'تعذر إرسال رسالة الاختبار عبر Supabase.'
  };
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const cfg = resolveSupabaseConfig();
  if (!cfg.resendApiKey) return { ok: false, error: 'RESEND_API_KEY not configured' };

  const fromAddr = cleanEnvSecret(process.env.RESEND_FROM || process.env.EMAIL_FROM) || 'GlucoSense AI <onboarding@resend.dev>';
  const payload: Record<string, unknown> = {
    from: fromAddr,
    to: [params.to],
    subject: params.subject,
    html: params.html
  };
  if (params.attachments && params.attachments.length > 0) {
    payload.attachments = params.attachments.map(a => ({
      filename: a.filename,
      content: a.content.toString('base64')
    }));
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.resendApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    return { ok: true, id: data.id };
  }
  return { ok: false, error: data?.message || `Resend HTTP ${res.status}` };
}

async function sendSupabaseEdgeFunctionEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}): Promise<{ ok: boolean; error?: string }> {
  const cfg = resolveSupabaseConfig();
  if (!cfg.emailFunctionUrl) return { ok: false, error: 'SUPABASE_EMAIL_FUNCTION_URL not configured' };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = cfg.serviceRoleKey || cfg.anonKey;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    headers['apikey'] = token;
  }

  const res = await fetch(cfg.emailFunctionUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      to: params.to,
      subject: params.subject,
      html: params.html,
      attachments: params.attachments?.map(a => ({
        filename: a.filename,
        contentBase64: a.content.toString('base64'),
        contentType: a.contentType || 'application/octet-stream'
      }))
    })
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true };
  return { ok: false, error: data?.error || data?.message || `Supabase Edge Function HTTP ${res.status}` };
}

const SMTP_USER_ENV_KEYS = ['SMTP_USER', 'GMAIL_USER', 'EMAIL_USER', 'MAIL_USER', 'gmail', 'GMAIL'] as const;
const SMTP_PASS_ENV_KEYS = [
  'SMTP_PASS',
  'GMAIL_APP_PASSWORD',
  'APP_PASSWORD',
  'GOOGLE_APP_PASSWORD',
  'EMAIL_PASSWORD',
  'GMAIL_PASSWORD',
  'MAIL_PASS',
  'GMAIL_PASS',
  'EMAIL_PASS',
  'gmail',
  'GMAIL'
] as const;

interface ResolvedSmtpConfig {
  user: string;
  pass: string;
  host: string;
  port: number;
  secure: boolean;
  sourceUserKey?: string;
  sourcePassKey?: string;
}

let cachedWorkingSmtp: ResolvedSmtpConfig | null = null;

function getSmtpEnvDiagnostics() {
  const detectedMailKeys = Object.keys(process.env)
    .filter(k => /supa|resend|brevo|sendgrid|smtp|mail|gmail|app_pass/i.test(k))
    .sort();

  const resolved = resolveSmtpCredentials();
  const strippedPass = resolved.pass.replace(/\s+/g, '');
  const sb = resolveSupabaseConfig();

  return {
    detectedMailKeys,
    supabaseConfigured: sb.configured,
    supabaseUrlKey: sb.urlKey,
    supabaseAnonKeyName: sb.anonKeyName,
    resendConfigured: Boolean(sb.resendApiKey),
    passLength: strippedPass.length,
    looksLike16CharAppPassword: /^[a-z]{16}$/i.test(strippedPass),
    hasSmtpUser: Boolean(resolved.user),
    hasSmtpPass: Boolean(strippedPass),
    sourceUserKey: resolved.sourceUserKey || null,
    sourcePassKey: resolved.sourcePassKey || null,
  };
}

function resolveSmtpCredentials(): ResolvedSmtpConfig {
  let user = '';
  let sourceUserKey: string | undefined;
  for (const key of SMTP_USER_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]);
    if (val && val.includes('@')) {
      user = val;
      sourceUserKey = key;
      break;
    }
  }

  let pass = '';
  let sourcePassKey: string | undefined;
  for (const key of SMTP_PASS_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]).replace(/\s+/g, '');
    if (val && !val.includes('@')) {
      pass = val;
      sourcePassKey = key;
      break;
    }
  }

  const host = cleanEnvSecret(process.env.SMTP_HOST) || 'smtp.gmail.com';
  const rawPort = parseInt(cleanEnvSecret(process.env.SMTP_PORT) || '465', 10);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const secure = port === 465;
  return { user, pass, host, port, secure, sourceUserKey, sourcePassKey };
}

function getCandidateSmtpConfigs(): ResolvedSmtpConfig[] {
  const host = cleanEnvSecret(process.env.SMTP_HOST) || 'smtp.gmail.com';
  const configuredPort = parseInt(cleanEnvSecret(process.env.SMTP_PORT) || '465', 10);
  const ports = Array.from(
    new Set([
      Number.isFinite(configuredPort) && configuredPort > 0 ? configuredPort : 465,
      465,
      587
    ])
  );

  const users: Array<{ value: string; key: string }> = [];
  const seenUsers = new Set<string>();
  for (const key of SMTP_USER_ENV_KEYS) {
    const val = cleanEnvSecret(process.env[key]);
    if (val && val.includes('@') && !seenUsers.has(val.toLowerCase())) {
      seenUsers.add(val.toLowerCase());
      users.push({ value: val, key });
    }
  }
  const emailFromRaw = cleanEnvSecret(process.env.EMAIL_FROM);
  const emailFromMatch = emailFromRaw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailFromMatch && !seenUsers.has(emailFromMatch[0].toLowerCase())) {
    seenUsers.add(emailFromMatch[0].toLowerCase());
    users.push({ value: emailFromMatch[0], key: 'EMAIL_FROM' });
  }

  const passes: Array<{ value: string; key: string }> = [];
  const seenPasses = new Set<string>();
  for (const key of SMTP_PASS_ENV_KEYS) {
    const cleaned = cleanEnvSecret(process.env[key]);
    const stripped = cleaned.replace(/\s+/g, '');
    if (stripped && !stripped.includes('@') && !seenPasses.has(stripped)) {
      seenPasses.add(stripped);
      passes.push({ value: stripped, key });
    }
  }

  const candidates: ResolvedSmtpConfig[] = [];
  for (const u of users) {
    for (const p of passes) {
      for (const port of ports) {
        candidates.push({
          user: u.value,
          pass: p.value,
          host,
          port,
          secure: port === 465,
          sourceUserKey: u.key,
          sourcePassKey: p.key
        });
      }
    }
  }
  return candidates;
}

function createTransportForConfig(cfg: ResolvedSmtpConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
}

async function getVerifiedTransporter(): Promise<{
  transporter: ReturnType<typeof nodemailer.createTransport>;
  config: ResolvedSmtpConfig;
}> {
  if (cachedWorkingSmtp) {
    try {
      const t = createTransportForConfig(cachedWorkingSmtp);
      await t.verify();
      return { transporter: t, config: cachedWorkingSmtp };
    } catch {
      cachedWorkingSmtp = null;
    }
  }

  const candidates = getCandidateSmtpConfigs();
  if (candidates.length === 0) {
    const err: any = new Error('SMTP_USER and SMTP_PASS environment variables are required to send emails.');
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  let lastError: any = null;
  for (const candidate of candidates) {
    const transporter = createTransportForConfig(candidate);
    try {
      await transporter.verify();
      cachedWorkingSmtp = candidate;
      return { transporter, config: candidate };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError;
}

function formatSmtpError(error: any): { status: number; code: string; message: string } {
  const raw = String(error?.message || '');
  const responseCode = error?.responseCode;
  const errCode = error?.code;
  const { user } = resolveSmtpCredentials();
  const sb = resolveSupabaseConfig();

  if (!sb.configured && errCode === 'SMTP_NOT_CONFIGURED') {
    return {
      status: 503,
      code: 'EMAIL_NOT_CONFIGURED',
      message: 'يرجى ضبط SMTP_USER و SMTP_PASS في Settings → Secrets لإرسال التقارير الطبية بالبريد الإلكتروني.'
    };
  }

  if (
    errCode === 'EAUTH' ||
    responseCode === 535 ||
    raw.includes('535-5.7.8') ||
    raw.includes('Invalid login') ||
    raw.includes('BadCredentials')
  ) {
    return {
      status: 503,
      code: 'SMTP_AUTH_FAILED',
      message: `فشل التحقق من كلمة مرور تطبيق Gmail للحساب ${user || 'SMTP_USER'} (535 BadCredentials). يرجى التأكد من إدخال كلمة مرور تطبيق (App Password) صحيحة من 16 حرفاً بدون مسافات في SMTP_PASS.`
    };
  }

  return {
    status: 502,
    code: 'EMAIL_SEND_FAILED',
    message: 'تعذر الاتصال بخدمة إرسال البريد الإلكتروني حالياً. يرجى المحاولة مرة أخرى لاحقاً.'
  };
}

const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function parseRecipientEmails(raw: unknown, maxCount = 5): { valid: string[]; invalid: string[] } {
  if (typeof raw !== 'string') return { valid: [], invalid: [] };
  const parts = raw
    .split(/[,;،\s]+/)
    .map(p => p.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const part of parts) {
    if (/[\r\n]/.test(part) || !STRICT_EMAIL_REGEX.test(part)) {
      invalid.push(part);
      continue;
    }
    const lower = part.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      valid.push(lower);
    }
  }
  return { valid: valid.slice(0, maxCount), invalid };
}

function isDeliverableReplyTo(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  if (/[\r\n]/.test(trimmed) || !STRICT_EMAIL_REGEX.test(trimmed)) return false;
  const domain = trimmed.split('@')[1] || '';
  if (domain === 'omar.com' || domain === 'example.com' || domain === 'localhost') return false;
  return true;
}

function sanitizeHeaderDisplayName(raw?: string): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n"<>\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 60);
}

function getFromAddress(userOverride?: string, displayNameOverride?: string) {
  const authenticatedSender = (userOverride || resolveSmtpCredentials().user || ADMIN_EMAIL).trim();
  const displayName = sanitizeHeaderDisplayName(displayNameOverride) || 'GlucoSense AI';
  // Always align the From address with the verified authenticated SMTP user so external providers
  // (Gmail, Yahoo, Outlook, iCloud, clinics) pass SPF/DKIM/DMARC instead of rejecting or spam-filtering.
  if (authenticatedSender && authenticatedSender.includes('@')) {
    return `"${displayName}" <${authenticatedSender}>`;
  }
  return cleanEnvSecret(process.env.EMAIL_FROM) || `"${displayName}" <${ADMIN_EMAIL}>`;
}

function verifyAdminSessionPayload(token: string): { sub: string; role: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_SECRET)
      .update(payload)
      .digest('base64url');
    if (!verifySecretString(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      decoded.role === 'admin' &&
      typeof decoded.sub === 'string' &&
      isAuthorizedAdminEmail(decoded.sub) &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    ) {
      return { sub: decoded.sub.trim().toLowerCase(), role: 'admin' };
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveAuthenticatedEmailSender(
  req: express.Request
): Promise<{ email: string; role: string; authType: 'firebase' | 'admin' | 'session' } | null> {
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
  if (!bearerToken) return null;

  const adminSession = verifyAdminSessionPayload(bearerToken);
  if (adminSession) {
    return { email: adminSession.sub, role: 'admin', authType: 'admin' };
  }

  const userSession = verifyUserSessionToken(bearerToken);
  if (userSession) {
    return { email: userSession.sub, role: userSession.role, authType: 'session' };
  }

  const fbUser = await verifyFirebaseUserToken(bearerToken);
  if (fbUser && fbUser.email) {
    return {
      email: fbUser.email,
      role: isAuthorizedAdminEmail(fbUser.email) ? 'admin' : 'user',
      authType: 'firebase'
    };
  }

  return null;
}

const reportRateLimitStore = new Map<string, number[]>();
const REPORT_RATE_LIMIT_MAX = 15;
const REPORT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function checkReportRateLimit(key: string): boolean {
  const now = Date.now();
  const timestamps = (reportRateLimitStore.get(key) || []).filter(ts => now - ts < REPORT_RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= REPORT_RATE_LIMIT_MAX) {
    reportRateLimitStore.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  reportRateLimitStore.set(key, timestamps);
  return true;
}

// API: Check email service status (checks Firebase Auth Email, Gmail SMTP, Supabase, Resend)
app.get('/api/email/status', async (_req, res) => {
  const diag = getSmtpEnvDiagnostics();
  const sb = resolveSupabaseConfig();
  const resolved = resolveSmtpCredentials();
  const fbStatus = await checkFirebaseEmailAuthEnabled();

  // Probe Gmail SMTP live
  let smtpWorking = false;
  let smtpConfig: { user: string; host: string; port: number } | null = null;
  let smtpErrorMsg: string | null = null;
  try {
    const verified = await getVerifiedTransporter();
    smtpWorking = true;
    smtpConfig = {
      user: verified.config.user,
      host: verified.config.host,
      port: verified.config.port
    };
  } catch (err: any) {
    smtpErrorMsg = formatSmtpError(err).message;
  }

  // 1. Firebase Auth Email active (with or without Gmail SMTP)
  if (fbStatus.enabled) {
    return res.json({
      configured: true,
      provider: 'firebase',
      service: smtpWorking ? 'Firebase Auth + Gmail SMTP' : 'Firebase Auth Email',
      sender: smtpWorking
        ? `${smtpConfig!.user} + Firebase Auth`
        : `noreply@${fbStatus.projectId || 'firebaseapp'}.firebaseapp.com`,
      host: smtpConfig?.host || resolved.host,
      port: smtpConfig?.port || resolved.port,
      firebaseEmailEnabled: true,
      smtpConfigured: smtpWorking,
      smtpSender: smtpConfig?.user || null,
      smtpError: smtpWorking ? null : smtpErrorMsg,
      ...diag
    });
  }

  // 2. Gmail SMTP active (even if Firebase Email is off)
  if (smtpWorking && smtpConfig) {
    return res.json({
      configured: true,
      provider: 'smtp',
      service: 'Gmail SMTP',
      sender: smtpConfig.user,
      host: smtpConfig.host,
      port: smtpConfig.port,
      firebaseEmailEnabled: false,
      smtpConfigured: true,
      smtpSender: smtpConfig.user,
      smtpError: null,
      ...diag
    });
  }

  // 3. Check Supabase Auth Email (if configured)
  if (sb.configured) {
    const sbHealth = await verifySupabaseConnection();
    if (sbHealth.ok) {
      return res.json({
        configured: true,
        provider: 'supabase',
        service: 'Supabase Auth Email',
        sender: sb.url,
        host: new URL(sb.url).host,
        port: 443,
        firebaseEmailEnabled: false,
        smtpConfigured: false,
        ...diag
      });
    }
    return res.status(503).json({
      configured: false,
      provider: 'supabase',
      code: 'SUPABASE_AUTH_ERROR',
      error: sbHealth.error || 'تعذر الاتصال بـ Supabase Auth.',
      sender: sb.url,
      firebaseEmailEnabled: false,
      smtpConfigured: false,
      ...diag
    });
  }

  // 4. Check Resend API
  if (sb.resendApiKey) {
    return res.json({
      configured: true,
      provider: 'resend',
      service: 'Resend Email API',
      sender: cleanEnvSecret(process.env.RESEND_FROM || process.env.EMAIL_FROM) || 'onboarding@resend.dev',
      firebaseEmailEnabled: false,
      smtpConfigured: false,
      ...diag
    });
  }

  return res.status(503).json({
    configured: false,
    provider: 'none',
    code: 'EMAIL_NOT_CONFIGURED',
    error: smtpErrorMsg || `خياران سريعان لتشغيل الإرسال فوراً: (1) تفعيل Email/Password من Firebase Console لمشروعك (${fbStatus.projectId || 'Firebase'}) بدون أي مفاتيح إضافية، أو (2) تحديث كلمة مرور التطبيق (SMTP_PASS) لحساب ${resolved.user || 'Gmail'} في Settings → Secrets.`,
    sender: resolved.user || null,
    host: resolved.host,
    port: resolved.port,
    firebaseEmailEnabled: false,
    smtpConfigured: false,
    ...diag
  });
});

// API: Send Test Email (Admin-only; prioritizes Gmail SMTP so any recipient works, falls back to Resend/Supabase)
app.post('/api/email/test', requireMlAdminAuth, async (req, res) => {
  try {
    const { to } = req.body;
    const sb = resolveSupabaseConfig();
    const resolved = resolveSmtpCredentials();
    let recipient = resolved.user || ADMIN_EMAIL;
    if (typeof to === 'string' && to.trim().length > 0) {
      const parsed = parseRecipientEmails(to, 1);
      if (parsed.valid.length === 0 || parsed.invalid.length > 0) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_RECIPIENT',
          error: 'يرجى إدخال بريد إلكتروني صحيح للمستلم.'
        });
      }
      recipient = parsed.valid[0];
    }

    const testHtml = `
      <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; background-color: #f8fafc; border-radius: 12px; max-width: 600px; margin: auto; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #0d9488; margin: 0;">المساعد الذكي للسكري (GlucoSense AI)</h2>
          <p style="color: #64748b; font-size: 14px; margin-top: 5px;">منظومة التحليل الأيضي والذكاء الاصطناعي</p>
        </div>
        <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #cbd5e1;">
          <h3 style="color: #0f766e; margin-top: 0;">🎉 تم ضبط نظام إرسال البريد الإلكتروني بنجاح!</h3>
          <p style="color: #334155; line-height: 1.6;">
            مرحباً، هذه رسالة تجريبية لتأكيد عمل نظام البريد الإلكتروني في منصة <strong>GlucoSense AI</strong>.
          </p>
          <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
            تاريخ الإرسال: ${escapeHtml(new Date().toLocaleString('ar-EG'))}
          </p>
        </div>
      </div>
    `;

    const testSubject = '✅ تجربة ناجحة: نظام إرسال الإيميلات يعمل بنجاح - GlucoSense AI';

    // 1. Primary: Verified Gmail SMTP (delivers to ANY recipient address worldwide)
    let smtpError: any = null;
    try {
      const { transporter, config } = await getVerifiedTransporter();
      const info = await transporter.sendMail({
        from: getFromAddress(config.user),
        to: recipient,
        subject: testSubject,
        html: testHtml,
      });
      const accepted = Array.isArray(info.accepted) ? info.accepted.map(String) : [];
      const rejected = Array.isArray(info.rejected) ? info.rejected.map(String) : [];
      if (accepted.length === 0 && rejected.length > 0) {
        return res.status(502).json({
          success: false,
          code: 'RECIPIENT_REJECTED',
          error: `رفض خادم البريد تسليم الرسالة إلى: ${rejected.join(', ')}`
        });
      }
      return res.json({ success: true, provider: 'smtp', messageId: info.messageId, recipient, accepted, rejected });
    } catch (err: any) {
      smtpError = err;
    }

    // 2. Fallback: Resend API
    if (sb.resendApiKey) {
      const r = await sendResendEmail({
        to: recipient,
        subject: testSubject,
        html: testHtml
      });
      if (r.ok) {
        return res.json({ success: true, provider: 'resend', messageId: r.id, recipient });
      }
    }

    // 3. Fallback: Supabase Auth OTP test email
    if (sb.configured) {
      const redirectTo = `${getAppBaseUrl(req)}/?activated=1&email=${encodeURIComponent(recipient)}`;
      const sbTest = await sendSupabaseOtpTestEmail(recipient, redirectTo);
      if (sbTest.ok) {
        return res.json({ success: true, provider: 'supabase', recipient });
      }
      return res.status(sbTest.status || 502).json({
        success: false,
        code: 'SUPABASE_SEND_FAILED',
        error: sbTest.error || 'تعذر إرسال رسالة الاختبار عبر Supabase.'
      });
    }

    const formatted = formatSmtpError(smtpError);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// Server-side active verification, activation link, and reset stores
const verificationStore = new Map<string, { code: string; expiresAt: number }>();
const activationTokens = new Map<string, { email: string; expiresAt: number }>();
const activatedEmails = new Set<string>();
const resetStore = new Map<string, { code: string; expiresAt: number }>();

function markEmailActivated(email: string) {
  const normalized = email.trim().toLowerCase();
  activatedEmails.add(normalized);
  const users = readServerUsers();
  const idx = users.findIndex(u => u.email.trim().toLowerCase() === normalized);
  if (idx !== -1 && !users[idx].emailVerified) {
    users[idx].emailVerified = true;
    users[idx].updatedAt = new Date().toISOString();
    writeServerUsers(users);
  }
}

function getAppBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const protoHeader = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto'].split(',')[0].trim()
    : req.protocol || 'https';
  const hostHeader = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : req.get('host') || `localhost:${PORT}`;
  return `${protoHeader}://${hostHeader}`;
}

function cleanDigits(val: unknown): string {
  if (!val) return '';
  return String(val)
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/\D/g, '')
    .trim();
}

// API: Send Verification Email (Branded Gmail SMTP / Resend -> Firebase Auth Email -> Supabase Auth)
app.post('/api/email/send-verification', async (req, res) => {
  try {
    const { email, code, name, password, resend } = req.body;
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'يرجى إدخال بريد إلكتروني صحيح.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const baseUrl = getAppBaseUrl(req);
    const sb = resolveSupabaseConfig();

    // Build custom activation link + 6-digit code for branded Arabic/English email (Gmail SMTP / Resend)
    const verificationCode = cleanDigits(code) || Math.floor(100000 + Math.random() * 900000).toString();
    const activationToken = crypto.randomBytes(24).toString('hex');
    const activationUrl = `${baseUrl}/api/email/activate?token=${encodeURIComponent(activationToken)}`;

    verificationStore.set(normalizedEmail, {
      code: verificationCode,
      expiresAt: Date.now() + 30 * 60 * 1000
    });

    activationTokens.set(activationToken, {
      email: normalizedEmail,
      expiresAt: Date.now() + 30 * 60 * 1000
    });

    const verificationHtml = `
      <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 24px; background-color: #f8fafc; border-radius: 16px; max-width: 580px; margin: auto; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; background-color: #0d9488; color: white; padding: 10px 18px; border-radius: 12px; font-weight: bold; font-size: 18px;">GlucoSense AI</div>
          <h2 style="color: #0f766e; margin-top: 14px; margin-bottom: 4px;">تفعيل حسابك الجديد</h2>
          <p style="color: #64748b; font-size: 13px; margin: 0;">منظومة الإدارة الذاتية والتحليل الذكي للسكري</p>
        </div>
        <div style="background-color: #ffffff; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0;">
          <p style="color: #334155; font-size: 15px; margin-top: 0;">مرحباً <strong>${escapeHtml(name || 'المستخدم الكريم')}</strong>،</p>
          <p style="color: #475569; font-size: 14px; line-height: 1.7;">
            اضغط على الزر التالي لتفعيل بريدك الإلكتروني فوراً ثم يمكنك تسجيل الدخول مباشرة:
          </p>
          <div style="text-align: center; margin: 26px 0;">
            <a href="${escapeHtml(activationUrl)}" style="display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 15px; padding: 14px 32px; border-radius: 12px;">
              ✅ تفعيل الحساب الآن / Activate Account
            </a>
          </div>
          <p style="color: #64748b; font-size: 13px; text-align: center; margin-bottom: 12px;">
            أو أدخل رمز التفعيل المكوّن من 6 أرقام داخل التطبيق:
          </p>
          <div style="text-align: center; margin: 14px 0 24px 0;">
            <span style="display: inline-block; font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #0d9488; background-color: #f0fdfa; padding: 12px 26px; border-radius: 12px; border: 2px dashed #0d9488; font-family: monospace;">
              ${escapeHtml(verificationCode)}
            </span>
          </div>
        </div>
      </div>
    `;

    const verificationSubject = `تفعيل حسابك في GlucoSense AI (رمز التأكيد: ${verificationCode})`;

    // 1. Primary: Verified Gmail SMTP
    let smtpError: any = null;
    try {
      const { transporter, config } = await getVerifiedTransporter();
      await transporter.sendMail({
        from: getFromAddress(config.user),
        to: normalizedEmail,
        subject: verificationSubject,
        html: verificationHtml,
      });
      return res.json({ success: true, provider: 'smtp', code: verificationCode });
    } catch (err: any) {
      smtpError = err;
    }

    // 2. Resend API (if configured)
    if (sb.resendApiKey) {
      const r = await sendResendEmail({
        to: normalizedEmail,
        subject: verificationSubject,
        html: verificationHtml
      });
      if (r.ok) {
        return res.json({ success: true, provider: 'resend', code: verificationCode });
      }
    }

    // 3. Automatic Fallback: Firebase Auth Email
    const fbRes = await sendFirebaseVerificationEmail({
      email: normalizedEmail,
      password: typeof password === 'string' ? password : undefined,
      name: typeof name === 'string' ? name : undefined,
      continueUrl: `${baseUrl}/?activated=1&email=${encodeURIComponent(normalizedEmail)}`
    });
    if (fbRes.ok) {
      return res.json({
        success: true,
        provider: 'firebase',
        autoConfirmed: Boolean(fbRes.alreadyVerified)
      });
    }

    // 4. Optional Supabase Auth Email (if configured)
    if (sb.configured) {
      const redirectTo = `${baseUrl}/?activated=1&email=${encodeURIComponent(normalizedEmail)}`;
      const sbResult = await sendSupabaseSignupEmail({
        email: normalizedEmail,
        password: typeof password === 'string' ? password : undefined,
        name: typeof name === 'string' ? name : undefined,
        redirectTo,
        forceResend: Boolean(resend)
      });

      if (sbResult.ok) {
        return res.json({
          success: true,
          provider: 'supabase',
          autoConfirmed: Boolean(sbResult.autoConfirmed)
        });
      }
    }

    if (!fbRes.disabled && fbRes.error) {
      return res.status(fbRes.status || 400).json({
        success: false,
        provider: 'firebase',
        error: fbRes.error
      });
    }

    const formatted = formatSmtpError(smtpError);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// API: Confirm Supabase email link redirect (#access_token=...)
app.post('/api/email/confirm-supabase', async (req, res) => {
  const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
  if (!accessToken) {
    return res.status(400).json({ success: false, error: 'Missing Supabase access token.' });
  }
  const verified = await verifySupabaseAccessToken(accessToken);
  if (!verified.ok || !verified.email) {
    return res.status(401).json({ success: false, error: 'رابط التفعيل غير صالح أو منتهي الصلاحية.' });
  }
  return res.json({ success: true, email: verified.email });
});

// API: Clickable Email Activation Link Handler (for Resend/SMTP links)
app.get('/api/email/activate', (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const entry = token ? activationTokens.get(token) : undefined;

  if (!entry || entry.expiresAt < Date.now()) {
    if (token) activationTokens.delete(token);
    return res.status(400).send(`
      <!doctype html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>انتهت صلاحية رابط التفعيل - GlucoSense AI</title>
        </head>
        <body style="font-family: system-ui, -apple-system, Arial, sans-serif; background:#f8fafc; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:16px;">
          <div style="background:#fff; max-width:440px; width:100%; border-radius:20px; padding:32px; text-align:center; border:1px solid #e2e8f0;">
            <h1 style="margin:0 0 10px; color:#0f172a; font-size:20px;">رابط التفعيل غير صالح أو منتهي الصلاحية</h1>
            <p style="margin:0 0 22px; color:#64748b; font-size:14px;">يرجى العودة إلى تطبيق GlucoSense AI وطلب إرسال رسالة تفعيل جديدة.</p>
            <a href="/" style="display:inline-block; background:#0d9488; color:#fff; text-decoration:none; padding:12px 24px; border-radius:12px; font-weight:700; font-size:14px;">العودة إلى التطبيق</a>
          </div>
        </body>
      </html>
    `);
  }

  markEmailActivated(entry.email);
  activationTokens.delete(token);
  verificationStore.delete(entry.email);

  return res.status(200).send(`
    <!doctype html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>تم تفعيل الحساب بنجاح - GlucoSense AI</title>
      </head>
      <body style="font-family: system-ui, -apple-system, Arial, sans-serif; background:#f0fdfa; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:16px;">
        <div style="background:#fff; max-width:460px; width:100%; border-radius:20px; padding:36px; text-align:center; border:1px solid #99f6e4;">
          <div style="width:60px; height:60px; border-radius:16px; background:#ccfbf1; color:#0f766e; display:flex; align-items:center; justify-content:center; margin:0 auto 16px; font-size:30px;">✓</div>
          <h1 style="margin:0 0 10px; color:#0f172a; font-size:22px;">تم تفعيل حسابك بنجاح!</h1>
          <p style="margin:0 0 24px; color:#334155; font-size:14px;">تم تأكيد البريد الإلكتروني <strong dir="ltr">${escapeHtml(entry.email)}</strong> بنجاح.</p>
          <a href="/?activated=1&email=${encodeURIComponent(entry.email)}" style="display:inline-block; background:#0d9488; color:#fff; text-decoration:none; padding:13px 28px; border-radius:12px; font-weight:700; font-size:14px;">الدخول إلى GlucoSense AI الآن</a>
        </div>
      </body>
    </html>
  `);
});

// API: Check if email has been activated (local store + server registry + live Firebase lookup + optional Supabase Admin check)
app.get('/api/email/activation-status', async (req, res) => {
  const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  if (!email) {
    return res.json({ activated: false });
  }
  const serverUsers = readServerUsers();
  const matched = serverUsers.find(u => u.email.trim().toLowerCase() === email);
  if (activatedEmails.has(email) || Boolean(matched?.emailVerified)) {
    return res.json({ activated: true });
  }
  const confirmedInFirebase = await checkFirebasePendingEmailVerified(email);
  if (confirmedInFirebase) {
    return res.json({ activated: true });
  }
  const confirmedInSupabase = await checkSupabaseAdminEmailConfirmed(email);
  return res.json({ activated: confirmedInSupabase });
});

// API: Verify 6-digit Code (supports both Supabase OTP & local verification store)
app.post('/api/email/check-verification', async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code || typeof email !== 'string') return res.json({ valid: false });
  const normalizedEmail = email.trim().toLowerCase();
  const inputCode = cleanDigits(code);

  const entry = verificationStore.get(normalizedEmail);
  if (entry && entry.code === inputCode && entry.expiresAt > Date.now()) {
    verificationStore.delete(normalizedEmail);
    markEmailActivated(normalizedEmail);
    return res.json({ valid: true });
  }

  if (isSupabaseEmailConfigured() && inputCode.length >= 6) {
    const sbOk = await verifySupabaseOtp(normalizedEmail, inputCode);
    if (sbOk) {
      return res.json({ valid: true });
    }
  }

  return res.json({ valid: false });
});

// API: Send Password Reset Email (Branded Gmail SMTP / Resend -> Firebase Auth -> Supabase Auth)
app.post('/api/email/send-reset-password', async (req, res) => {
  try {
    const { email, code, name } = req.body;
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const sb = resolveSupabaseConfig();
    const redirectTo = `${getAppBaseUrl(req)}/?reset=1&email=${encodeURIComponent(normalizedEmail)}`;

    const resetCode = cleanDigits(code) || Math.floor(100000 + Math.random() * 900000).toString();
    resetStore.set(normalizedEmail, {
      code: resetCode,
      expiresAt: Date.now() + 15 * 60 * 1000
    });

    const resetHtml = `
      <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 24px; background-color: #f8fafc; border-radius: 16px; max-width: 580px; margin: auto; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; background-color: #0d9488; color: white; padding: 10px 18px; border-radius: 12px; font-weight: bold; font-size: 18px;">GlucoSense AI</div>
          <h2 style="color: #0f766e; margin-top: 14px; margin-bottom: 4px;">إعادة تعيين كلمة المرور</h2>
        </div>
        <div style="background-color: #ffffff; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0;">
          <p style="color: #334155; font-size: 15px; margin-top: 0;">مرحباً <strong>${escapeHtml(name || 'المستخدم الكريم')}</strong>،</p>
          <p style="color: #475569; font-size: 14px; line-height: 1.6;">استخدم الرمز التالي لتعيين كلمة مرور جديدة:</p>
          <div style="text-align: center; margin: 24px 0;">
            <span style="display: inline-block; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0d9488; background-color: #f0fdfa; padding: 14px 30px; border-radius: 12px; border: 2px dashed #0d9488; font-family: monospace;">
              ${escapeHtml(resetCode)}
            </span>
          </div>
        </div>
      </div>
    `;

    const resetSubject = `رمز إعادة تعيين كلمة المرور: ${resetCode} - GlucoSense AI`;

    // 1. Primary: Verified Gmail SMTP
    let smtpError: any = null;
    try {
      const { transporter, config } = await getVerifiedTransporter();
      await transporter.sendMail({
        from: getFromAddress(config.user),
        to: normalizedEmail,
        subject: resetSubject,
        html: resetHtml,
      });
      return res.json({ success: true, provider: 'smtp', code: resetCode });
    } catch (err: any) {
      smtpError = err;
    }

    // 2. Resend API
    if (sb.resendApiKey) {
      const r = await sendResendEmail({
        to: normalizedEmail,
        subject: resetSubject,
        html: resetHtml
      });
      if (r.ok) return res.json({ success: true, provider: 'resend', code: resetCode });
    }

    // 3. Automatic Fallback: Firebase Auth Password Reset
    const fbReset = await sendFirebasePasswordResetEmail(normalizedEmail, redirectTo);
    if (fbReset.ok) {
      return res.json({ success: true, provider: 'firebase' });
    }

    // 4. Optional Supabase Auth Recovery
    if (sb.configured) {
      const sbRes = await sendSupabaseRecoveryEmail(normalizedEmail, redirectTo);
      if (sbRes.ok) {
        return res.json({ success: true, provider: 'supabase' });
      }
    }

    const formatted = formatSmtpError(smtpError);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// API: Check Reset Code (Server fallback)
app.post('/api/email/check-reset-code', (req, res) => {
  const { email, code } = req.body;
  if (!email || !code || typeof email !== 'string') return res.json({ valid: false });
  const normalizedEmail = email.trim().toLowerCase();
  const inputCode = cleanDigits(code);
  const entry = resetStore.get(normalizedEmail);
  if (entry && entry.code === inputCode && entry.expiresAt > Date.now()) {
    resetStore.delete(normalizedEmail);
    return res.json({ valid: true });
  }
  return res.json({ valid: false });
});

const ALLOWED_ATTACHMENT_EXTS = new Set([
  '.pdf',
  '.csv',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx'
]);
const MAX_TOTAL_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB

function sanitizeAttachmentFilename(raw: string): string {
  const baseName = path.basename(raw || 'report.pdf');
  const ext = path.extname(baseName).toLowerCase();
  const stem = baseName
    .slice(0, ext ? -ext.length : undefined)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  const safeStem = stem || 'medical_report';
  return `${safeStem.slice(0, 100)}${ext || '.pdf'}`;
}

// API: Send Glucose Report to Email (Any authenticated user can send to any recipient email(s))
app.post('/api/email/send-report', async (req, res) => {
  try {
    const authUser = await resolveAuthenticatedEmailSender(req);
    if (!authUser) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        error: 'يرجى تسجيل الدخول بحسابك أولاً لتتمكن من إرسال التقارير الطبية بالبريد الإلكتروني.'
      });
    }

    if (!checkReportRateLimit(authUser.email)) {
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز الحد المؤقت لإرسال التقارير. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.'
      });
    }

    const { to, userName, avgGlucose, totalLogs, inRangePercent, notes, recentReadings, attachments } = req.body;
    const { valid: recipients, invalid: invalidRecipients } = parseRecipientEmails(to, 5);
    if (recipients.length === 0 || invalidRecipients.length > 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_RECIPIENT',
        error:
          invalidRecipients.length > 0
            ? `يوجد بريد إلكتروني غير صالح: ${invalidRecipients[0]}. يرجى التأكد من كتابة البريد بشكل صحيح.`
            : 'يرجى إدخال بريد إلكتروني صحيح للمستلم.'
      });
    }

    // Validate optional attachments before dispatching
    const mailAttachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [];
    if (Array.isArray(attachments)) {
      if (attachments.length > 3) {
        return res.status(400).json({ success: false, error: 'الحد الأقصى للمرفقات هو 3 ملفات فقط لكل رسالة.' });
      }
      let totalBytes = 0;
      for (const item of attachments) {
        if (!item || typeof item.filename !== 'string' || typeof item.contentBase64 !== 'string') {
          return res.status(400).json({ success: false, error: 'صيغة الملف المرفق غير صالحة.' });
        }
        const safeName = sanitizeAttachmentFilename(item.filename);
        const ext = path.extname(safeName).toLowerCase();
        if (!ALLOWED_ATTACHMENT_EXTS.has(ext)) {
          return res.status(400).json({
            success: false,
            error: `نوع الملف (${ext || 'غير معروف'}) غير مسموح. الأنواع المسموحة: PDF, CSV, TXT, PNG, JPG, WEBP, DOC/DOCX, XLS/XLSX.`
          });
        }
        const cleanedBase64 = item.contentBase64.replace(/^data:[^;]+;base64,/, '').trim();
        const buf = Buffer.from(cleanedBase64, 'base64');
        if (buf.length === 0) continue;
        totalBytes += buf.length;
        if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
          return res.status(400).json({
            success: false,
            error: 'حجم المرفقات يتجاوز الحد الأقصى المسموح به (8 ميجابايت).'
          });
        }
        mailAttachments.push({
          filename: safeName,
          content: buf,
          contentType: typeof item.contentType === 'string' ? item.contentType : undefined
        });
      }
    }

    const recipientHeader = recipients.join(', ');
    const displayUserName = typeof userName === 'string' && userName.trim() ? userName.trim() : authUser.email;
    const replyToAddress = isDeliverableReplyTo(authUser.email) ? authUser.email : undefined;
    const avgDisplay = avgGlucose === undefined || avgGlucose === null || avgGlucose === ''
      ? '--'
      : /mg\/dl|mmol\/l/i.test(String(avgGlucose))
        ? String(avgGlucose)
        : `${avgGlucose} mg/dL`;

    const safeReadings = Array.isArray(recentReadings) ? recentReadings.slice(0, 12) : [];
    const readingsRowsHtml = safeReadings.length > 0
      ? `
        <h4 style="color: #0f766e; margin: 20px 0 8px;">أحدث القراءات المسجلة:</h4>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: right;">
          <thead>
            <tr style="background-color: #f1f5f9; color: #334155;">
              <th style="padding: 6px 8px; border: 1px solid #e2e8f0;">التاريخ والوقت</th>
              <th style="padding: 6px 8px; border: 1px solid #e2e8f0;">القراءة</th>
              <th style="padding: 6px 8px; border: 1px solid #e2e8f0;">التوقيت</th>
              <th style="padding: 6px 8px; border: 1px solid #e2e8f0;">الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${safeReadings.map((r: any) => `
              <tr>
                <td style="padding: 6px 8px; border: 1px solid #e2e8f0;">${escapeHtml(r?.recordedAt || '-')}</td>
                <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-weight: bold;">${escapeHtml(r?.glucoseDisplay || '-')}</td>
                <td style="padding: 6px 8px; border: 1px solid #e2e8f0;">${escapeHtml(r?.timing || '-')}</td>
                <td style="padding: 6px 8px; border: 1px solid #e2e8f0;">${escapeHtml(r?.category || '-')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `
      : '';

    const attachmentsNoticeHtml = mailAttachments.length > 0
      ? `<p style="margin-top: 14px; color: #0f766e; font-size: 12px; font-weight: bold;">📎 المرفقات: ${escapeHtml(mailAttachments.map(a => a.filename).join(' ، '))}</p>`
      : '';

    const reportSubject = `📊 التقرير الطبي الدوري لمتابعة سكر الدم - ${sanitizeHeaderDisplayName(displayUserName) || 'المستخدم'}`;
    const reportHtml = `
      <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; background-color: #f8fafc; border-radius: 12px; max-width: 640px; margin: auto; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #0d9488; margin: 0;">تقرير متابعة سكر الدم السريري</h2>
          <p style="color: #64748b; font-size: 13px; margin-top: 5px;">تم التوليد والإرسال عبر منصة GlucoSense AI</p>
        </div>
        
        <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #cbd5e1;">
          <p style="color: #334155; font-size: 14px;"><strong>اسم المريض / المرسل:</strong> ${escapeHtml(displayUserName)}</p>
          <p style="color: #334155; font-size: 14px;"><strong>بريد الحساب المرسل:</strong> <span dir="ltr">${escapeHtml(authUser.email)}</span></p>
          <p style="color: #334155; font-size: 14px;"><strong>تاريخ إصدار التقرير:</strong> ${escapeHtml(new Date().toLocaleDateString('ar-EG'))}</p>
          
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 15px 0;" />
          
          <h4 style="color: #0f766e; margin-bottom: 10px;">ملخص المؤشرات الحيوية:</h4>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: right;">
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px; border: 1px solid #e2e8f0;">متوسط سكر الدم:</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold; color: #0d9488;">${escapeHtml(avgDisplay)}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">إجمالي القراءات المسجلة:</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold;">${escapeHtml(totalLogs ?? 0)} قراءة</td>
            </tr>
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px; border: 1px solid #e2e8f0;">نسبة القراءات ضمن النطاق الطبيعي:</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold; color: #16a34a;">${escapeHtml(inRangePercent ?? '--')}%</td>
            </tr>
          </table>

          ${readingsRowsHtml}
          ${notes ? `<p style="margin-top: 15px; color: #475569; font-size: 13px;"><strong>ملاحظات:</strong> ${escapeHtml(notes)}</p>` : ''}
          ${attachmentsNoticeHtml}

          <div style="margin-top: 20px; padding: 12px; background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; font-size: 11px; color: #92400e;">
            <strong>تنبيه طبي:</strong> هذا التقرير مخصص للإدارة الذاتية والتوعية الأكاديمية ولا يُعد تشخيصاً طبياً نهائياً. يرجى مراجعة الطبيب المختص لمناقشة النتائج.
          </div>
        </div>
      </div>
    `;

    const sb = resolveSupabaseConfig();

    // 1. Primary: Verified Gmail SMTP (sends cleanly to ANY external recipient email with full attachments & Reply-To)
    let smtpError: any = null;
    try {
      const { transporter, config } = await getVerifiedTransporter();
      const senderLabel = sanitizeHeaderDisplayName(displayUserName)
        ? `${sanitizeHeaderDisplayName(displayUserName)} - GlucoSense AI`
        : 'GlucoSense AI';
      const info = await transporter.sendMail({
        from: getFromAddress(config.user, senderLabel),
        to: recipients,
        replyTo: replyToAddress,
        subject: reportSubject,
        attachments: mailAttachments.length > 0 ? mailAttachments : undefined,
        html: reportHtml,
      });

      const accepted = Array.isArray(info.accepted) ? info.accepted.map(String) : [];
      const rejected = Array.isArray(info.rejected) ? info.rejected.map(String) : [];
      if (accepted.length === 0 && rejected.length > 0) {
        return res.status(502).json({
          success: false,
          code: 'RECIPIENT_REJECTED',
          error: `تعذر تسليم البريد إلى العنوان التالي: ${rejected.join(', ')}`
        });
      }

      return res.json({
        success: true,
        provider: 'smtp',
        recipient: recipientHeader,
        recipients,
        accepted,
        rejected,
        messageId: info.messageId,
        attachmentsCount: mailAttachments.length
      });
    } catch (smtpErr: any) {
      smtpError = smtpErr;
    }

    // 2. Fallback: Resend API
    if (sb.resendApiKey) {
      let sentCount = 0;
      for (const rcpt of recipients) {
        const r = await sendResendEmail({
          to: rcpt,
          subject: reportSubject,
          html: reportHtml,
          attachments: mailAttachments
        });
        if (r.ok) sentCount++;
      }
      if (sentCount > 0) {
        return res.json({
          success: true,
          provider: 'resend',
          recipient: recipientHeader,
          recipients,
          attachmentsCount: mailAttachments.length
        });
      }
    }

    // 3. Fallback: Supabase Edge Function
    if (sb.emailFunctionUrl) {
      let sentCount = 0;
      for (const rcpt of recipients) {
        const edgeRes = await sendSupabaseEdgeFunctionEmail({
          to: rcpt,
          subject: reportSubject,
          html: reportHtml,
          attachments: mailAttachments
        });
        if (edgeRes.ok) sentCount++;
      }
      if (sentCount > 0) {
        return res.json({
          success: true,
          provider: 'supabase',
          recipient: recipientHeader,
          recipients,
          attachmentsCount: mailAttachments.length
        });
      }
    }

    if (sb.configured) {
      return res.status(503).json({
        success: false,
        code: 'REPORT_MAILER_NEEDED',
        error: 'بريد Supabase Auth مخصص لتفعيل الحسابات واستعادة كلمة المرور فقط؛ لإرسال التقارير الطبية يرجى ضبط Gmail SMTP أو RESEND_API_KEY.'
      });
    }
    const formatted = formatSmtpError(smtpError);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    return res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// =========================================================================
// Machine Learning Training & Prediction APIs
// =========================================================================

// API: Get exact dataset requirements & schema for training
app.get('/api/ml/schema', (_req, res) => {
  res.json({
    success: true,
    schema: MODEL_SCHEMA_SPEC
  });
});

// API: Check ML Admin API Key configuration status
app.get('/api/ml/auth-status', (_req, res) => {
  const hasEnvKey = Boolean((process.env.ML_ADMIN_API_KEY || '').trim());
  const hasClaimedKey = Boolean(readClaimedKey());
  res.json({
    success: true,
    envKeyConfigured: hasEnvKey,
    claimedKeyConfigured: hasClaimedKey,
    needsFirstRunClaim: !hasEnvKey && !hasClaimedKey
  });
});

// API: One-time first-run ML Admin API Key claim (locked once claimed or when ML_ADMIN_API_KEY env is set)
app.post('/api/ml/claim-key', (req, res) => {
  if ((process.env.ML_ADMIN_API_KEY || '').trim()) {
    return res.status(409).json({
      success: false,
      error: 'ML_ADMIN_API_KEY is already configured in environment settings.'
    });
  }
  if (readClaimedKey()) {
    return res.status(409).json({
      success: false,
      error: 'An admin API key has already been claimed on this server.'
    });
  }

  const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  if (rawKey.length < 12) {
    return res.status(400).json({
      success: false,
      error: 'API key must be at least 12 characters long.'
    });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(rawKey, salt, 64).toString('hex');

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(
    CLAIMED_KEY_PATH,
    JSON.stringify({ salt, hash, claimedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );

  res.json({
    success: true,
    message: 'Admin ML API key configured successfully. Keep this key safe for API training calls.'
  });
});

// API: Get active model status & evaluation metrics
app.get('/api/ml/model', (_req, res) => {
  const artifact = loadModelArtifact();
  if (!artifact) {
    return res.json({
      success: true,
      trained: false,
      mode: 'baseline_estimator',
      message: 'No custom dataset trained yet. Upload your dataset via POST /api/ml/train to activate your trained model.'
    });
  }

  res.json({
    success: true,
    trained: true,
    mode: 'trained_model',
    model: {
      modelVersion: artifact.modelVersion,
      modelType: artifact.modelType || 'random_forest',
      algorithm: artifact.algorithm,
      datasetName: artifact.datasetName,
      datasetSourceUrl: artifact.datasetSourceUrl,
      datasetSources: artifact.datasetSources,
      trainedAt: artifact.trainedAt,
      featureNames: artifact.featureNames,
      featureImportances: artifact.featureImportances,
      hyperparameters: artifact.hyperparameters,
      metrics: artifact.metrics
    }
  });
});

// API: Train Gradient Boosted Trees (GBDT) model on user's actual dataset (JSON records or CSV text)
app.post('/api/ml/train', requireMlAdminAuth, (req, res) => {
  try {
    const { datasetName, datasetSourceUrl, records, csv, nTrees, maxDepth, testSplitRatio } = req.body || {};

    let parsedRecords = records;
    if (typeof csv === 'string' && csv.trim().length > 0) {
      parsedRecords = parseCsvToRecords(csv);
    }

    if (!Array.isArray(parsedRecords) || parsedRecords.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Provide either a non-empty "records" JSON array or a "csv" string.',
        schemaEndpoint: '/api/ml/schema'
      });
    }

    const { artifact, skippedRows } = trainRandomForestModel({
      records: parsedRecords,
      datasetName: typeof datasetName === 'string' ? datasetName : undefined,
      datasetSourceUrl: typeof datasetSourceUrl === 'string' ? datasetSourceUrl : undefined,
      nTrees: typeof nTrees === 'number' ? nTrees : undefined,
      maxDepth: typeof maxDepth === 'number' ? maxDepth : undefined,
      testSplitRatio: typeof testSplitRatio === 'number' ? testSplitRatio : undefined
    });

    res.json({
      success: true,
      message: 'Model trained and persisted successfully.',
      skippedRows,
      model: {
        modelVersion: artifact.modelVersion,
        modelType: artifact.modelType || 'gbdt',
        algorithm: artifact.algorithm,
        datasetName: artifact.datasetName,
        datasetSourceUrl: artifact.datasetSourceUrl,
        datasetSources: artifact.datasetSources,
        trainedAt: artifact.trainedAt,
        featureNames: artifact.featureNames,
        featureImportances: artifact.featureImportances,
        hyperparameters: artifact.hyperparameters,
        metrics: artifact.metrics
      }
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message || 'Model training failed.'
    });
  }
});

// API: Run live prediction using the trained model
app.post('/api/ml/predict', (req, res) => {
  try {
    const artifact = loadModelArtifact();
    if (!artifact) {
      return res.json({
        success: true,
        trained: false,
        prediction: null
      });
    }

    const { age, bmi, familyHistory, physicalActivity, systolicBP, fastingGlucose, hba1c, insulin, smokingStatus, heartDisease } = req.body || {};
    if (typeof age !== 'number' || typeof bmi !== 'number') {
      return res.status(400).json({
        success: false,
        error: 'Valid numeric "age" and "bmi" are required.'
      });
    }

    const prediction = predictWithTrainedModel(artifact, {
      age,
      bmi,
      familyHistory: Boolean(familyHistory),
      physicalActivity: physicalActivity ?? 'light',
      systolicBP: typeof systolicBP === 'number' ? systolicBP : undefined,
      fastingGlucose: typeof fastingGlucose === 'number' ? fastingGlucose : undefined,
      hba1c: typeof hba1c === 'number' ? hba1c : undefined,
      insulin: typeof insulin === 'number' ? insulin : undefined,
      smokingStatus: typeof smokingStatus === 'string' || typeof smokingStatus === 'number' ? smokingStatus as any : undefined,
      heartDisease: typeof heartDisease === 'boolean' || typeof heartDisease === 'number' ? heartDisease : undefined
    });

    res.json({
      success: true,
      trained: true,
      prediction,
      datasetName: artifact.datasetName,
      trainedAt: artifact.trainedAt
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message || 'Prediction failed.'
    });
  }
});

// API: Delete / Reset custom trained model
app.delete('/api/ml/model', requireMlAdminAuth, (_req, res) => {
  try {
    const deleted = deleteModelArtifact();
    res.json({
      success: true,
      deleted,
      message: deleted ? 'Custom trained model deleted.' : 'No custom trained model existed.'
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete model.'
    });
  }
});
// API: Gemini Bilingual Diabetes Assistant
app.post('/api/assistant/chat', async (req, res) => {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({ success: false, error: 'GEMINI_API_KEY is not configured' });
    }

    const { message, language = 'ar', history = [] } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    const isAr = language === 'ar';
    const systemPrompt = isAr
      ? 'أنت مساعد ذكي لتطبيق GlucoSense AI لمتابعة السكري ونمط الحياة الصحي. أجب باللغة العربية بأسلوب واضح ومختصر ودقيق علمياً، ولا تشخّص أو تصف أدوية، وذكّر المستخدم بمراجعة الطبيب في الحالات الطارئة.'
      : 'You are the GlucoSense AI assistant for diabetes tracking and healthy lifestyle guidance. Reply concisely and accurately in English without diagnosing or prescribing medication, and advise consulting a doctor for emergencies.';

    const contents = [
      ...history.slice(-6).map((m: any) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.content || '') }]
      })),
      { role: 'user', parts: [{ text: message }] }
    ];

    const geminiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents
        })
      }
    );

    const data: any = await geminiRes.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!geminiRes.ok || !reply) {
      return res.status(502).json({ success: false, error: data?.error?.message || 'Gemini API failed' });
    }

    res.json({ success: true, reply });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || 'Assistant error' });
  }
});
// Vite Middleware for Development / Static for Production
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.use((_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 GlucoSense Full-Stack Server running at http://localhost:${PORT}`);
  });
}

startServer();
