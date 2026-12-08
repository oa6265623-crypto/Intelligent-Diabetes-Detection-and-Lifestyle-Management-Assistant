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
const ENV_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || FIXED_ADMIN_EMAIL).trim().toLowerCase();
const ADMIN_EMAIL = FIXED_ADMIN_EMAIL;
const ALLOWED_ADMIN_EMAILS = new Set([FIXED_ADMIN_EMAIL, ENV_ADMIN_EMAIL]);
const TEST_USER_EMAIL = (process.env.TEST_USER_EMAIL || 'test@omar.com').trim().toLowerCase();

app.use(express.json({ limit: '15mb' }));

// Read Firebase public web apiKey for verifying Firebase Auth ID tokens
function getFirebaseWebApiKey(): string | null {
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
const SESSION_SIGNING_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

function assertInsideDataDir(targetPath: string) {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
}

interface ClaimedKeyStore {
  salt: string;
  hash: string;
  claimedAt: string;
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
      sub: email,
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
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
      ALLOWED_ADMIN_EMAILS.has(decoded.sub.trim().toLowerCase()) &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

async function verifyFirebaseAdminToken(idToken: string): Promise<boolean> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey || !idToken || idToken.length < 50) return false;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      }
    );
    if (!res.ok) return false;
    const data = await res.json();
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user || typeof user.email !== 'string') return false;
    return ALLOWED_ADMIN_EMAILS.has(user.email.trim().toLowerCase()) && Boolean(user.emailVerified);
  } catch {
    return false;
  }
}

async function requireMlAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Check signed single-admin session token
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

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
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

// API: Single-Admin Login (verifies ADMIN_EMAIL + ADMIN_PASSWORD env OR scrypt hash)
app.post('/api/admin/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!ALLOWED_ADMIN_EMAILS.has(email)) {
    return res.status(403).json({
      success: false,
      error: 'هذا البريد غير مصرّح له بالدخول كأدمن.'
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
      id: 'admin_primary',
      email,
      name: 'مدير النظام',
      role: 'admin'
    }
  });
});

// API: Fixed Test Patient Login (Server-verified against TEST_USER_PASSWORD env)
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

  const now = new Date().toISOString();
  return res.json({
    success: true,
    user: {
      id: 'usr_test_omar',
      name: 'عمر (حساب مستخدم)',
      email: TEST_USER_EMAIL,
      role: 'user',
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
// Gmail SMTP Email Endpoints
// =========================================================================
function cleanEnvSecret(raw?: string): string {
  return (raw || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function resolveSmtpCredentials() {
  const user = cleanEnvSecret(
    process.env.SMTP_USER ||
    process.env.GMAIL_USER ||
    process.env.EMAIL_USER
  );
  const pass = cleanEnvSecret(
    process.env.SMTP_PASS ||
    process.env.GMAIL_APP_PASSWORD ||
    process.env.GMAIL_PASS ||
    process.env.EMAIL_PASS
  ).replace(/\s+/g, '');
  const host = cleanEnvSecret(process.env.SMTP_HOST) || 'smtp.gmail.com';
  const port = parseInt(cleanEnvSecret(process.env.SMTP_PORT) || '465', 10);
  // Port 465 requires implicit TLS (secure: true); port 587 requires STARTTLS (secure: false)
  const secure = port === 465;
  return { user, pass, host, port, secure };
}

function getTransporter() {
  const { user, pass, host, port, secure } = resolveSmtpCredentials();

  if (!user || !pass) {
    const err: any = new Error('SMTP_USER and SMTP_PASS environment variables are required to send emails.');
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
}

function formatSmtpError(error: any): { status: number; code: string; message: string } {
  const raw = String(error?.message || '');
  const responseCode = error?.responseCode;
  const errCode = error?.code;
  const { user } = resolveSmtpCredentials();

  if (errCode === 'SMTP_NOT_CONFIGURED') {
    return {
      status: 503,
      code: 'SMTP_NOT_CONFIGURED',
      message: 'مفتاح إرسال البريد (SMTP_PASS) غير مضبوط في إعدادات الأسرار (Settings → Secrets). يرجى إضافة كلمة مرور تطبيق Gmail الجديدة في Secrets ثم إعادة المحاولة.'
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
      message: `رفض خادم Gmail بيانات المصادقة للحساب (${user || 'SMTP_USER'}). كلمة مرور التطبيق (App Password) غير صالحة أو تم إلغاؤها من Google — يرجى إنشاء App Password جديدة من إعدادات أمان حساب Google وتحديث SMTP_PASS في Secrets.`
    };
  }

  return {
    status: 502,
    code: 'SMTP_SEND_FAILED',
    message: 'تعذر الاتصال بخادم البريد الإلكتروني حالياً. يرجى المحاولة مرة أخرى لاحقاً.'
  };
}

function getFromAddress() {
  const { user } = resolveSmtpCredentials();
  const sender = user || ADMIN_EMAIL;
  return process.env.EMAIL_FROM || `GlucoSense AI <${sender}>`;
}

// API: Check email service status
app.get('/api/email/status', async (_req, res) => {
  const { user, pass, host, port } = resolveSmtpCredentials();
  try {
    const transporter = getTransporter();
    await transporter.verify();
    res.json({
      configured: true,
      service: 'Gmail SMTP',
      sender: user,
      host,
      port,
      hasSmtpUser: Boolean(user),
      hasSmtpPass: Boolean(pass),
    });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    res.status(formatted.status).json({
      configured: false,
      code: formatted.code,
      error: formatted.message,
      sender: user || null,
      host,
      port,
      hasSmtpUser: Boolean(user),
      hasSmtpPass: Boolean(pass),
    });
  }
});

// API: Send Test Email (Admin-only)
app.post('/api/email/test', requireMlAdminAuth, async (req, res) => {
  try {
    const { to } = req.body;
    const recipient = (typeof to === 'string' && to.trim()) || process.env.SMTP_USER || ADMIN_EMAIL;
    const transporter = getTransporter();

    const info = await transporter.sendMail({
      from: getFromAddress(),
      to: recipient,
      subject: '✅ تجربة ناجحة: نظام إرسال الإيميلات يعمل بنجاح - GlucoSense AI',
      html: `
        <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; background-color: #f8fafc; border-radius: 12px; max-width: 600px; margin: auto; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h2 style="color: #0d9488; margin: 0;">المساعد الذكي للسكري (GlucoSense AI)</h2>
            <p style="color: #64748b; font-size: 14px; margin-top: 5px;">منظومة التحليل الأيضي والذكاء الاصطناعي</p>
          </div>
          <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #cbd5e1;">
            <h3 style="color: #0f766e; margin-top: 0;">🎉 تم ضبط خادم البريد Gmail بنجاح!</h3>
            <p style="color: #334155; line-height: 1.6;">
              مرحباً، هذه رسالة تجريبية لتأكيد ربط خادم البريد الإلكتروني الفعلي عبر حسابك في <strong>Gmail</strong>.
            </p>
            <div style="background-color: #f0fdfa; padding: 12px; border-radius: 6px; border-right: 4px solid #0d9488; margin: 15px 0;">
              <p style="margin: 0; color: #115e59; font-size: 13px;">
                <strong>حالة النظام:</strong> الاتصال بخادم البريد (SMTP) موثق ويعمل بكفاءة لإرسال التقارير وتأكيد الحسابات.
              </p>
            </div>
            <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
              تاريخ الإرسال: ${escapeHtml(new Date().toLocaleString('ar-EG'))}
            </p>
          </div>
          <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 11px;">
            هذه الرسالة تم إنشاؤها آلياً من منصة GlucoSense AI.
          </div>
        </div>
      `,
    });

    res.json({ success: true, messageId: info.messageId, recipient });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// Server-side active verification and reset codes store
const verificationStore = new Map<string, { code: string; expiresAt: number }>();
const resetStore = new Map<string, { code: string; expiresAt: number }>();

function cleanDigits(val: unknown): string {
  if (!val) return '';
  return String(val)
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/\D/g, '')
    .trim();
}

// API: Send Verification Code Email
app.post('/api/email/send-verification', async (req, res) => {
  try {
    const { email, code, name } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const transporter = getTransporter();
    const verificationCode = cleanDigits(code) || Math.floor(100000 + Math.random() * 900000).toString();

    verificationStore.set(normalizedEmail, {
      code: verificationCode,
      expiresAt: Date.now() + 15 * 60 * 1000
    });

    await transporter.sendMail({
      from: getFromAddress(),
      to: normalizedEmail,
      subject: `رمز تأكيد الحساب الخاص بك: ${verificationCode} - GlucoSense AI`,
      html: `
        <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 24px; background-color: #f8fafc; border-radius: 16px; max-width: 580px; margin: auto; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background-color: #0d9488; color: white; padding: 10px 18px; border-radius: 12px; font-weight: bold; font-size: 18px;">GlucoSense AI</div>
            <h2 style="color: #0f766e; margin-top: 14px; margin-bottom: 4px;">تأكيد حسابك الجديد</h2>
            <p style="color: #64748b; font-size: 13px; margin: 0;">منظومة الإدارة الذاتية والتحليل الذكي للسكري</p>
          </div>
          <div style="background-color: #ffffff; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
            <p style="color: #334155; font-size: 15px; margin-top: 0;">مرحباً <strong>${escapeHtml(name || 'المستخدم الكريم')}</strong>،</p>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
              شكراً لانضمامك إلى منصة <strong>GlucoSense AI</strong>. لإتمام إنشاء حسابك والبدء في تتبع قراءاتك الصحية، يرجى إدخال رمز التأكيد التالي:
            </p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="display: inline-block; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0d9488; background-color: #f0fdfa; padding: 14px 30px; border-radius: 12px; border: 2px dashed #0d9488; font-family: monospace;">
                ${escapeHtml(verificationCode)}
              </span>
            </div>
            <div style="background-color: #f8fafc; padding: 12px 16px; border-radius: 8px; border-right: 4px solid #0d9488; margin-top: 20px;">
              <p style="margin: 0; color: #475569; font-size: 12px; line-height: 1.5;">
                ⏱️ هذا الرمز صالح للاستخدام لمدة <strong>15 دقيقة</strong> فقط. لا تشارك هذا الرمز مع أي شخص لحماية حسابك وبياناتك الصحية.
              </p>
            </div>
          </div>
          <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 11px;">
            تم إرسال هذا البريد تلقائياً من خادم GlucoSense AI • لا تقم بالرد على هذه الرسالة
          </div>
        </div>
      `,
    });

    res.json({ success: true, code: verificationCode });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
  }
});

// API: Verify Code check (Server verification fallback)
app.post('/api/email/check-verification', (req, res) => {
  const { email, code } = req.body;
  if (!email || !code || typeof email !== 'string') return res.json({ valid: false });
  const normalizedEmail = email.trim().toLowerCase();
  const inputCode = cleanDigits(code);
  const entry = verificationStore.get(normalizedEmail);
  if (entry && entry.code === inputCode && entry.expiresAt > Date.now()) {
    verificationStore.delete(normalizedEmail);
    return res.json({ valid: true });
  }
  return res.json({ valid: false });
});

// API: Send Password Reset Code Email
app.post('/api/email/send-reset-password', async (req, res) => {
  try {
    const { email, code, name } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const transporter = getTransporter();
    const resetCode = cleanDigits(code) || Math.floor(100000 + Math.random() * 900000).toString();

    resetStore.set(normalizedEmail, {
      code: resetCode,
      expiresAt: Date.now() + 15 * 60 * 1000
    });

    await transporter.sendMail({
      from: getFromAddress(),
      to: normalizedEmail,
      subject: `رمز إعادة تعيين كلمة المرور: ${resetCode} - GlucoSense AI`,
      html: `
        <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 24px; background-color: #f8fafc; border-radius: 16px; max-width: 580px; margin: auto; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background-color: #0d9488; color: white; padding: 10px 18px; border-radius: 12px; font-weight: bold; font-size: 18px;">GlucoSense AI</div>
            <h2 style="color: #0f766e; margin-top: 14px; margin-bottom: 4px;">إعادة تعيين كلمة المرور</h2>
            <p style="color: #64748b; font-size: 13px; margin: 0;">طلب استعادة بيانات الدخول للحساب</p>
          </div>
          <div style="background-color: #ffffff; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
            <p style="color: #334155; font-size: 15px; margin-top: 0;">مرحباً <strong>${escapeHtml(name || 'المستخدم الكريم')}</strong>،</p>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
              تلقينا طلباً لإعادة تعيين كلمة المرور لحسابك المرتبط بهذا البريد في منصة <strong>GlucoSense AI</strong>. استخدم الرمز التالي لتعيين كلمة مرور جديدة:
            </p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="display: inline-block; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0d9488; background-color: #f0fdfa; padding: 14px 30px; border-radius: 12px; border: 2px dashed #0d9488; font-family: monospace;">
                ${escapeHtml(resetCode)}
              </span>
            </div>
            <div style="background-color: #fffbeb; padding: 12px 16px; border-radius: 8px; border-right: 4px solid #f59e0b; margin-top: 20px;">
              <p style="margin: 0; color: #92400e; font-size: 12px; line-height: 1.5;">
                ⚠️ إذا لم تكن قد طلبت استعادة كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان وسيبقى حسابك محمياً. الرمز صالح لمدة <strong>15 دقيقة</strong> فقط.
              </p>
            </div>
          </div>
          <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 11px;">
            تم إرسال هذا البريد تلقائياً من خادم GlucoSense AI • لا تقم بالرد على هذه الرسالة
          </div>
        </div>
      `,
    });

    res.json({ success: true, code: resetCode });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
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

// API: Send Glucose Report to Email
app.post('/api/email/send-report', async (req, res) => {
  try {
    const { to, userName, avgGlucose, totalLogs, inRangePercent, notes } = req.body;
    if (!to || typeof to !== 'string' || !to.includes('@')) {
      return res.status(400).json({ success: false, error: 'A valid recipient email address is required.' });
    }
    const recipient = to.trim();
    const transporter = getTransporter();

    await transporter.sendMail({
      from: getFromAddress(),
      to: recipient,
      subject: `📊 التقرير الطبي الدوري لمتابعة سكر الدم - ${escapeHtml(userName || 'المستخدم')}`,
      html: `
        <div style="font-family: Arial, sans-serif; direction: rtl; text-align: right; padding: 20px; background-color: #f8fafc; border-radius: 12px; max-width: 600px; margin: auto; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h2 style="color: #0d9488; margin: 0;">تقرير متابعة سكر الدم السريري</h2>
            <p style="color: #64748b; font-size: 13px; margin-top: 5px;">تم التوليد آلياً عبر منصة GlucoSense AI</p>
          </div>
          
          <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #cbd5e1;">
            <p style="color: #334155; font-size: 14px;"><strong>اسم المريض:</strong> ${escapeHtml(userName || 'المستخدم')}</p>
            <p style="color: #334155; font-size: 14px;"><strong>تاريخ إصدار التقرير:</strong> ${escapeHtml(new Date().toLocaleDateString('ar-EG'))}</p>
            
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 15px 0;" />
            
            <h4 style="color: #0f766e; margin-bottom: 10px;">ملخص المؤشرات الحيوية:</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: right;">
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px; border: 1px solid #e2e8f0;">متوسط سكر الدم (7 أيام):</td>
                <td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: bold; color: #0d9488;">${escapeHtml(avgGlucose ?? '--')} mg/dL</td>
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

            ${notes ? `<p style="margin-top: 15px; color: #475569; font-size: 13px;"><strong>ملاحظات:</strong> ${escapeHtml(notes)}</p>` : ''}

            <div style="margin-top: 20px; padding: 12px; background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; font-size: 11px; color: #92400e;">
              <strong>تنبيه طبي:</strong> هذا التقرير مخصص للإدارة الذاتية والتوعية الأكاديمية ولا يُعد تشخيصاً طبياً نهائياً. يرجى مراجعة الطبيب المختص لمناقشة النتائج.
            </div>
          </div>
        </div>
      `,
    });

    res.json({ success: true, recipient });
  } catch (error: any) {
    const formatted = formatSmtpError(error);
    res.status(formatted.status).json({ success: false, code: formatted.code, error: formatted.message });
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
      algorithm: artifact.algorithm,
      datasetName: artifact.datasetName,
      trainedAt: artifact.trainedAt,
      featureNames: artifact.featureNames,
      featureImportances: artifact.featureImportances,
      hyperparameters: artifact.hyperparameters,
      metrics: artifact.metrics
    }
  });
});

// API: Train Random Forest model on user's actual dataset (JSON records or CSV text)
app.post('/api/ml/train', requireMlAdminAuth, (req, res) => {
  try {
    const { datasetName, records, csv, nTrees, maxDepth, testSplitRatio } = req.body || {};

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
        algorithm: artifact.algorithm,
        datasetName: artifact.datasetName,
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

    const { age, bmi, familyHistory, physicalActivity, systolicBP, fastingGlucose, hba1c, insulin } = req.body || {};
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
      insulin: typeof insulin === 'number' ? insulin : undefined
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

// Vite Middleware for Development / Static for Production
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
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
