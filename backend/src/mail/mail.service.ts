import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';

export interface MailResult {
  sent: boolean;
  reason?: string;
}

@Injectable()
export class MailService {
  private isSmtpConfigured(): boolean {
    const user = (process.env.SMTP_USER || '').trim();
    const pass = (process.env.SMTP_PASS || '').trim();
    if (!user || !pass) return false;
    if (user.includes('your-gmail') || pass.includes('your-16-char')) return false;
    return true;
  }

  private createTransport() {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 587);
    const user = (process.env.SMTP_USER || '').trim();
    const pass = (process.env.SMTP_PASS || '').trim();

    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  private async sendEmail({
    to,
    subject,
    html,
    text,
  }: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<MailResult> {
    if (!this.isSmtpConfigured()) {
      console.log(`[NOTIFICATION CONSOLE LOG] To: ${to} | Subject: ${subject}\n${text}`);
      return {
        sent: false,
        reason: 'Email/notification service not configured yet — logged to server console.',
      };
    }

    try {
      const transporter = this.createTransport();
      const from = process.env.SMTP_FROM || process.env.SMTP_USER;
      await transporter.sendMail({ from, to, subject, text, html });
      return { sent: true };
    } catch (error) {
      console.error('Gmail SMTP send failed:', error);
      return {
        sent: false,
        reason: error instanceof Error ? error.message : 'SMTP delivery failed',
      };
    }
  }

  async sendFirstLoginCredentialsEmail(params: {
    to: string;
    fullName: string;
    role: string;
    temporaryPassword: string;
  }): Promise<MailResult> {
    const subject = 'School Transport — Your Account & Temporary Password';
    const text = [
      `Hello ${params.fullName},`,
      '',
      `An administrator created your ${params.role.toUpperCase()} account for School Transport.`,
      `Username (Email): ${params.to}`,
      `Temporary Password: ${params.temporaryPassword}`,
      '',
      'For security, you will be required to verify an email code and change this password on your first sign-in.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <h2>Welcome to School Transport</h2>
        <p>Hello <strong>${params.fullName}</strong>,</p>
        <p>Your <strong>${params.role.toUpperCase()}</strong> account has been created.</p>
        <div style="background: #f1f5f9; padding: 14px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 4px 0;"><strong>Username (Email):</strong> ${params.to}</p>
          <p style="margin: 4px 0;"><strong>Temporary Password:</strong> <code>${params.temporaryPassword}</code></p>
        </div>
        <p>When you sign in for the first time, we will send a 6-digit verification code to this email so you can set your permanent password.</p>
      </div>
    `;

    return this.sendEmail({ to: params.to, subject, text, html });
  }

  async sendVerificationCodeEmail(params: {
    to: string;
    fullName: string;
    code: string;
    purpose: 'first_login' | 'password_reset';
  }): Promise<MailResult> {
    const isFirstLogin = params.purpose === 'first_login';
    const subject = isFirstLogin
      ? 'School Transport — First-Login Verification Code'
      : 'School Transport — Password Reset Code';
    const heading = isFirstLogin
      ? 'Verify Your First-Time Password Change'
      : 'Password Reset Verification Code';

    const text = [
      `Hello ${params.fullName},`,
      '',
      `Your 6-digit verification code is: ${params.code}`,
      'This code expires in 15 minutes.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <h2>${heading}</h2>
        <p>Hello <strong>${params.fullName}</strong>,</p>
        <p>Enter the following 6-digit verification code to continue changing your password:</p>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 14px 20px; border-radius: 8px; display: inline-block; font-size: 24px; font-weight: bold; letter-spacing: 6px; color: #1d4ed8;">
          ${params.code}
        </div>
        <p style="color: #64748b; font-size: 13px; margin-top: 16px;">This code expires in 15 minutes.</p>
      </div>
    `;

    return this.sendEmail({ to: params.to, subject, text, html });
  }
}
