import { FirebaseService } from './firebaseService';

async function parseJsonSafe(res: Response) {
  try {
    return await res.json();
  } catch {
    return { success: false, configured: false, error: `HTTP ${res.status}` };
  }
}

export class EmailService {
  /**
   * Check SMTP configuration status
   */
  static async checkStatus(): Promise<{
    configured: boolean;
    provider?: 'firebase' | 'supabase' | 'resend' | 'smtp' | 'none';
    service?: string;
    sender?: string | null;
    host?: string;
    port?: number;
    firebaseEmailEnabled?: boolean;
    supabaseConfigured?: boolean;
    resendConfigured?: boolean;
    smtpConfigured?: boolean;
    hasSmtpUser?: boolean;
    hasSmtpPass?: boolean;
    passLength?: number;
    looksLike16CharAppPassword?: boolean;
    detectedMailKeys?: string[];
    code?: string;
    error?: string;
  }> {
    try {
      const res = await fetch('/api/email/status');
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { configured: false, error: err.message };
    }
  }

  /**
   * Check if an email address has been activated via the clickable email link (Supabase or SMTP)
   */
  static async checkActivationStatus(email: string): Promise<{ activated: boolean }> {
    try {
      const res = await fetch(`/api/email/activation-status?email=${encodeURIComponent(email.trim().toLowerCase())}`);
      const data = await parseJsonSafe(res);
      return { activated: Boolean(data?.activated) };
    } catch {
      return { activated: false };
    }
  }

  /**
   * Confirm email activation when returning from a Supabase Auth confirmation redirect (#access_token=...)
   */
  static async confirmSupabaseRedirect(accessToken: string, email?: string): Promise<{ success: boolean; email?: string }> {
    try {
      const res = await fetch('/api/email/confirm-supabase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, email }),
      });
      return await parseJsonSafe(res);
    } catch {
      return { success: false };
    }
  }

  /**
   * Send a test email to verify Supabase / Resend / Gmail SMTP connection (Admin-only)
   */
  static async sendTestEmail(
    toEmail?: string,
    adminToken?: string | null
  ): Promise<{ success: boolean; provider?: string; messageId?: string; recipient?: string; code?: string; error?: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) {
        headers['Authorization'] = `Bearer ${adminToken}`;
      } else {
        const idToken = await FirebaseService.getCurrentIdToken();
        if (idToken) {
          headers['Authorization'] = `Bearer ${idToken}`;
        }
      }
      const res = await fetch('/api/email/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({ to: toEmail }),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Send medical glucose monitoring summary report (with optional PDF + uploaded attachments)
   */
  static async sendReport(
    payload: {
      to: string;
      userName: string;
      senderEmail?: string;
      avgGlucose: string;
      totalLogs: number;
      inRangePercent: number;
      notes?: string;
      recentReadings?: Array<{
        recordedAt: string;
        glucoseDisplay: string;
        timing: string;
        category: string;
      }>;
      attachments?: Array<{
        filename: string;
        contentBase64: string;
        contentType?: string;
      }>;
    },
    adminToken?: string | null
  ): Promise<{
    success: boolean;
    provider?: string;
    recipient?: string;
    recipients?: string[];
    accepted?: string[];
    rejected?: string[];
    messageId?: string;
    attachmentsCount?: number;
    code?: string;
    error?: string;
  }> {
    try {
      const authHeaders: Record<string, string> = {};
      const fbIdToken = await FirebaseService.getCurrentIdToken().catch(() => null);
      if (fbIdToken) {
        authHeaders['Authorization'] = `Bearer ${fbIdToken}`;
      } else if (adminToken) {
        authHeaders['Authorization'] = `Bearer ${adminToken}`;
      } else {
        const { ApiService } = await import('./api');
        Object.assign(authHeaders, await ApiService.getAuthHeaders(adminToken));
      }
      const res = await fetch('/api/email/send-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify(payload),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Send account verification email (uses Supabase Auth Email when configured, falls back to Resend / SMTP)
   */
  static async sendVerificationCode(
    email: string,
    name?: string,
    code?: string,
    password?: string,
    resend?: boolean
  ): Promise<{ success: boolean; provider?: string; autoConfirmed?: boolean; code?: string; error?: string }> {
    try {
      const res = await fetch('/api/email/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          name,
          code: code?.trim(),
          password,
          resend: Boolean(resend)
        }),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Send password reset email (uses Supabase Auth Recovery when configured, falls back to Resend / SMTP)
   */
  static async sendPasswordResetCode(
    email: string,
    name?: string,
    code?: string
  ): Promise<{ success: boolean; provider?: string; code?: string; error?: string }> {
    try {
      const res = await fetch('/api/email/send-reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), name, code: code?.trim() }),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }
}
