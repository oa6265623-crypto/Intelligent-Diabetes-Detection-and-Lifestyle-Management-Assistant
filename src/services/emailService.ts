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
  static async checkStatus(): Promise<{ configured: boolean; service?: string; sender?: string; code?: string; error?: string }> {
    try {
      const res = await fetch('/api/email/status');
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { configured: false, error: err.message };
    }
  }

  /**
   * Send a test email to verify Gmail SMTP connection (Admin-only)
   */
  static async sendTestEmail(
    toEmail?: string,
    adminToken?: string | null
  ): Promise<{ success: boolean; messageId?: string; recipient?: string; code?: string; error?: string }> {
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
   * Send medical glucose monitoring summary report to doctor or patient email
   */
  static async sendReport(payload: {
    to: string;
    userName: string;
    avgGlucose: string;
    totalLogs: number;
    inRangePercent: number;
    notes?: string;
  }): Promise<{ success: boolean; code?: string; error?: string }> {
    try {
      const res = await fetch('/api/email/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Send account verification code
   */
  static async sendVerificationCode(
    email: string,
    name?: string,
    code?: string
  ): Promise<{ success: boolean; code?: string; error?: string }> {
    try {
      const res = await fetch('/api/email/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), name, code: code?.trim() }),
      });
      return await parseJsonSafe(res);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Send password reset code
   */
  static async sendPasswordResetCode(
    email: string,
    name?: string,
    code?: string
  ): Promise<{ success: boolean; code?: string; error?: string }> {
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
