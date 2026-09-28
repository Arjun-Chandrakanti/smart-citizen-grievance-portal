import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Transactional Email Service powered by Nodemailer and Gmail SMTP.
 *
 * Requirements:
 * - SMTP_HOST: Default 'smtp.gmail.com'
 * - SMTP_PORT: Default 465
 * - SMTP_SECURE: Default true
 * - SMTP_USER: Gmail address (e.g. your_email@gmail.com)
 * - SMTP_PASSWORD: Gmail App Password (16-character generated password)
 * - Optional: SMTP_FROM (defaults to '"Smart Citizen Grievance Portal" <SMTP_USER>')
 *
 * Security:
 * - Passwords, credentials, and verification tokens are NEVER logged.
 * - SMTP credentials are strictly server-side and never exposed to the client.
 */

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

let runtimeSmtpConfig: Partial<SmtpConfig> = {};

export function updateRuntimeSmtpConfig(config: Partial<SmtpConfig>): void {
  runtimeSmtpConfig = { ...runtimeSmtpConfig, ...config };
  transporterInstance = null; // force recreation
}

export function getRuntimeSmtpDetails(): {
  isConfigured: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  hasPass: boolean;
} {
  const cfg = getSmtpConfig();
  return {
    isConfigured: Boolean(cfg.user && cfg.pass),
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    user: cfg.user ? `${cfg.user.substring(0, 3)}***@${cfg.user.split('@')[1] || '...'}` : '',
    hasPass: Boolean(cfg.pass)
  };
}

function getSmtpConfig(): SmtpConfig {
  const host = (runtimeSmtpConfig.host || process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = runtimeSmtpConfig.port || parseInt(process.env.SMTP_PORT || '465', 10);
  const secure = runtimeSmtpConfig.secure !== undefined
    ? runtimeSmtpConfig.secure
    : (process.env.SMTP_SECURE !== undefined
      ? (process.env.SMTP_SECURE === 'true' || process.env.SMTP_SECURE === '1')
      : (port === 465));
  const user = (runtimeSmtpConfig.user || process.env.SMTP_USER || '').trim().replace(/^['"]|['"]$/g, '');
  const pass = (runtimeSmtpConfig.pass || process.env.SMTP_PASSWORD || '').trim().replace(/^['"]|['"]$/g, '');

  return { host, port, secure, user, pass };
}

let transporterInstance: Transporter | null = null;
let lastTransporterKey = '';

/**
 * Returns a configured Nodemailer Transporter instance or null if credentials are not set.
 * Lazy-initialized and re-created if configuration changes.
 */
export function getMailTransporter(): Transporter | null {
  const { host, port, secure, user, pass } = getSmtpConfig();
  if (!user || !pass) {
    return null;
  }

  const currentKey = `${host}:${port}:${secure}:${user}:${pass}`;
  if (!transporterInstance || lastTransporterKey !== currentKey) {
    transporterInstance = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass
      }
    });
    lastTransporterKey = currentKey;
  }
  return transporterInstance;
}

/**
 * Tests connection to the SMTP server using configured credentials.
 */
export async function testSmtpConnection(): Promise<{ success: boolean; error?: string }> {
  const transporter = getMailTransporter();
  if (!transporter) {
    return {
      success: false,
      error: 'SMTP credentials are not configured. Please supply SMTP_USER and SMTP_PASSWORD.'
    };
  }

  try {
    await transporter.verify();
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'SMTP connection verification failed.'
    };
  }
}

/**
 * Checks whether Gmail SMTP is configured with valid user credentials.
 */
export function isSmtpConfigured(): boolean {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

// Backwards-compatible alias for any legacy references
export const isResendConfigured = isSmtpConfigured;

/**
 * Gets the sanitized 'From' header address.
 * Uses SMTP_FROM if provided, otherwise defaults to the authenticated SMTP_USER address.
 */
function getFromEmail(): string {
  const customFrom = (process.env.SMTP_FROM || '').trim().replace(/^['"]|['"]$/g, '');
  if (customFrom) {
    return customFrom;
  }
  const user = (process.env.SMTP_USER || '').trim().replace(/^['"]|['"]$/g, '');
  if (user) {
    return `"Smart Citizen Grievance Portal" <${user}>`;
  }
  return '"Smart Citizen Grievance Portal" <no-reply@gmail.com>';
}

/**
 * Returns the configured portal base URL for transactional CTAs.
 */
export function getPortalUrl(): string {
  const url = process.env.APP_URL || process.env.VITE_APP_URL || '';
  if (url && url !== 'MY_APP_URL') {
    return url.replace(/\/$/, '');
  }
  return 'http://localhost:3000';
}

/**
 * Helper to safely format ISO dates into human-readable Indian Standard / Civic formats.
 */
function formatEmailDate(dateStr?: string): string {
  try {
    const d = dateStr ? new Date(dateStr) : new Date();
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return dateStr || new Date().toISOString();
  }
}

export interface EmailDispatchResult {
  success: boolean;
  deliveredTo: string;
  deliveredViaSmtp?: boolean;
  isTestingRedirect?: boolean;
  messageId?: string;
  error?: string;
}

export interface DispatchedEmailRecord {
  id: string;
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  type: string;
  trackingId?: string;
  sentAt: string;
  deliveredViaSmtp: boolean;
  smtpError?: string;
}

const dispatchedEmailsStore: DispatchedEmailRecord[] = [];

export function getDispatchedEmails(filterTo?: string): DispatchedEmailRecord[] {
  if (filterTo) {
    const clean = filterTo.trim().toLowerCase();
    return dispatchedEmailsStore.filter(e => e.to.toLowerCase() === clean);
  }
  return [...dispatchedEmailsStore];
}

export function clearDispatchedEmails(): void {
  dispatchedEmailsStore.length = 0;
}

/**
 * Dispatches an email via Gmail SMTP (Nodemailer) with error handling.
 * If SMTP is configured, sends via Gmail SMTP directly to the recipient's inbox.
 * Also stores the dispatched transactional email in the portal mailbox store.
 * CRITICAL: Never logs passwords, tokens, or private keys.
 */
async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  type: 'VERIFY_EMAIL' | 'GRIEVANCE_SUBMITTED' | 'GRIEVANCE_ASSIGNED' | 'GRIEVANCE_STATUS' | 'GRIEVANCE_RESOLVED';
  trackingId?: string;
}): Promise<EmailDispatchResult> {
  const { to, subject, html, text, type, trackingId } = params;
  const from = getFromEmail();
  const emailId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const transporter = getMailTransporter();

  let deliveredViaSmtp = false;
  let smtpError: string | undefined;

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        html,
        text
      });
      deliveredViaSmtp = true;
      console.log(`[Gmail SMTP] Successfully delivered ${type} email directly to ${to}. Message ID: ${info.messageId || emailId}`);
    } catch (err: any) {
      smtpError = err?.message || String(err);
      console.warn(`[Gmail SMTP] Outbound SMTP error for ${to}:`, smtpError);
    }
  } else {
    smtpError = 'SMTP credentials not configured (email recorded in portal civic mailbox)';
    console.log(`[Civic Mailbox] Dispatched ${type} email to ${to} (available in portal mailbox)`);
  }

  // Store in portal mailbox for testing and verification
  dispatchedEmailsStore.unshift({
    id: emailId,
    to,
    from,
    subject,
    html,
    text,
    type,
    trackingId,
    sentAt: new Date().toISOString(),
    deliveredViaSmtp,
    smtpError
  });

  // Limit memory store to 100 entries
  if (dispatchedEmailsStore.length > 100) {
    dispatchedEmailsStore.pop();
  }

  return {
    success: true,
    deliveredTo: to,
    deliveredViaSmtp,
    messageId: emailId,
    error: smtpError
  };
}

// =========================================================================
// HTML TEMPLATE BUILDERS (Responsive, polished civic styling)
// =========================================================================

/**
 * Common base layout wrapper for all transactional emails.
 */
function wrapEmailTemplate(contentHtml: string, previewText: string): string {
  const portalUrl = getPortalUrl();
  const currentYear = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart Citizen Grievance Portal</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      color: #1e293b;
    }
    table {
      border-collapse: collapse;
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <!-- Hidden Preview Text -->
  <div style="display: none; max-height: 0px; overflow: hidden; opacity: 0;">
    ${previewText}
  </div>

  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Container Card -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);">
          
          <!-- Top Civic Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); padding: 28px 32px; text-align: left; border-bottom: 3px solid #2563eb;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="display: inline-block; background-color: rgba(255, 255, 255, 0.12); padding: 4px 10px; border-radius: 6px; font-size: 10px; font-weight: 700; color: #93c5fd; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 8px;">
                      Official Municipal Citizen Services
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.02em; line-height: 1.2;">
                      Smart Citizen Grievance Portal
                    </div>
                    <div style="font-size: 12px; color: #cbd5e1; margin-top: 4px;">
                      Public Works, Sanitation, Utilities & Grievance Redressal
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body Content -->
          <tr>
            <td style="padding: 32px 32px 24px 32px;">
              ${contentHtml}
            </td>
          </tr>

          <!-- Portal Action Bar -->
          <tr>
            <td style="padding: 0 32px 28px 32px; text-align: center;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <a href="${portalUrl}" target="_blank" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);">
                      Open Grievance Portal &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Official Civic Footer -->
          <tr>
            <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 24px 32px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 600; color: #475569;">
                Smart Citizen Grievance Redressal System
              </p>
              <p style="margin: 0 0 12px 0; font-size: 11px; color: #94a3b8; line-height: 1.4;">
                This is an official automated administrative notification. Please do not reply directly to this email address.
              </p>
              <p style="margin: 0; font-size: 11px; color: #94a3b8;">
                &copy; ${currentYear} Smart Citizen Grievance Redressal Initiative. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// =========================================================================
// 1. SEND ACCOUNT VERIFICATION EMAIL (SECURE VERIFICATION LINK)
// =========================================================================

/**
 * Sends Citizen registration verification email prior to filling registration details.
 * Matches exact format specified:
 * Subject: Verify your email address
 * Body:
 * Welcome to Smart Citizen Grievance Portal.
 * Please verify your email address to continue with registration.
 * Button: [ Click to Verify Email ]
 * If you did not request this, you can ignore this email.
 */
export async function sendRegistrationVerificationEmail(
  email: string,
  verificationUrl: string
): Promise<EmailDispatchResult> {
  const subject = 'Verify your email address';
  const previewText = 'Please verify your email address to continue with registration.';

  const contentHtml = `
    <div style="margin-bottom: 24px;">
      <h2 style="margin: 0 0 12px 0; font-size: 22px; font-weight: 700; color: #0f172a;">
        Verify your email address
      </h2>
      <p style="margin: 0 0 12px 0; font-size: 15px; color: #334155; line-height: 1.6;">
        Welcome to Smart Citizen Grievance Portal.
      </p>
      <p style="margin: 0 0 24px 0; font-size: 15px; color: #334155; line-height: 1.6;">
        Please verify your email address to continue with registration.
      </p>
    </div>

    <!-- CTA Button Box -->
    <div style="text-align: center; margin: 32px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px 20px;">
      <a href="${verificationUrl}" target="_blank" rel="noopener noreferrer" style="background-color: #2563eb; color: #ffffff; padding: 14px 36px; border-radius: 8px; font-size: 15px; font-weight: 700; text-decoration: none; display: inline-block; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">
        Click to Verify Email
      </a>
      <div style="margin-top: 14px; font-size: 12px; color: #64748b;">
        ⏱️ This verification link is valid for 24 hours.
      </div>
    </div>

    <!-- Direct URL Box -->
    <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 20px 0;">
      <div style="font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 6px;">
        Button not working? Copy and paste this URL into your browser:
      </div>
      <div style="word-break: break-all; font-family: monospace; font-size: 11px; color: #2563eb; line-height: 1.5;">
        <a href="${verificationUrl}" style="color: #2563eb; text-decoration: underline;">${verificationUrl}</a>
      </div>
    </div>

    <p style="margin: 24px 0 0 0; font-size: 13px; color: #64748b; line-height: 1.5;">
      If you did not request this, you can ignore this email.
    </p>
  `;

  const text = `Welcome to Smart Citizen Grievance Portal.\n\nPlease verify your email address to continue with registration.\n\nClick to Verify Email:\n${verificationUrl}\n\nIf you did not request this, you can ignore this email.`;

  return sendMail({
    to: email,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'VERIFY_EMAIL'
  });
}

/**
 * Sends a secure email verification link to activate a new citizen account.
 * Security: Uses a cryptographically random token with expiration; no passwords or sensitive data in URL.
 */
export async function sendVerificationEmail(
  email: string,
  verificationUrl: string,
  citizenName?: string
): Promise<EmailDispatchResult> {
  const recipientName = citizenName ? citizenName.trim() : 'Citizen';
  const subject = 'Verify Your Email Address - Smart Citizen Grievance Portal';
  const previewText = `Click the verification link to activate your Smart Citizen Grievance Portal account.`;

  const contentHtml = `
    <div style="margin-bottom: 24px;">
      <h2 style="margin: 0 0 10px 0; font-size: 22px; font-weight: 700; color: #0f172a;">
        Verify Your Email Address
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Hello <strong>${recipientName}</strong>,
      </p>
      <p style="margin: 10px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Thank you for registering an account on the <strong>Smart Citizen Grievance Portal</strong>. To activate your account and access municipal services, please click the button below to verify your email address.
      </p>
    </div>

    <!-- CTA Button Box -->
    <div style="text-align: center; margin: 32px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px 20px;">
      <a href="${verificationUrl}" target="_blank" rel="noopener noreferrer" style="background-color: #2563eb; color: #ffffff; padding: 14px 36px; border-radius: 8px; font-size: 15px; font-weight: 700; text-decoration: none; display: inline-block; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">
        Verify Email Address
      </a>
      <div style="margin-top: 14px; font-size: 12px; color: #64748b;">
        ⏱️ This link is valid for 24 hours and can only be used once.
      </div>
    </div>

    <!-- Direct URL Box -->
    <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 20px 0;">
      <div style="font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 6px;">
        Button not working? Copy and paste this URL into your browser:
      </div>
      <div style="word-break: break-all; font-family: monospace; font-size: 11px; color: #2563eb; line-height: 1.5;">
        <a href="${verificationUrl}" style="color: #2563eb; text-decoration: underline;">${verificationUrl}</a>
      </div>
    </div>

    <!-- Security Notice -->
    <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 14px 16px; border-radius: 6px; margin: 24px 0;">
      <div style="font-size: 12px; font-weight: 700; color: #92400e; margin-bottom: 4px;">
        🛡️ Security Notice
      </div>
      <div style="font-size: 12px; color: #78350f; line-height: 1.5;">
        If you did not register for an account on the Smart Citizen Grievance Portal, please disregard this email. Your email will not be activated without clicking this verification link.
      </div>
    </div>
  `;

  const text = `Hello ${recipientName},\n\nThank you for registering on the Smart Citizen Grievance Portal.\n\nPlease verify your email address to activate your account by clicking the link below:\n\n${verificationUrl}\n\nThis verification link is valid for 24 hours and can only be used once.\n\nIf you did not register for an account, please ignore this email.`;

  return sendMail({
    to: email,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'VERIFY_EMAIL'
  });
}

// =========================================================================
// 2. SEND GRIEVANCE SUBMITTED EMAIL
// =========================================================================

export interface GrievanceEmailParams {
  citizenEmail: string;
  citizenName: string;
  trackingId: string;
  categoryName: string;
  departmentName?: string;
  wardArea?: string;
  slaDueAt?: string;
  submissionDate?: string;
}

/**
 * Dispatches formal confirmation email when a citizen lodges a grievance.
 */
export async function sendGrievanceSubmittedEmail(params: GrievanceEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    slaDueAt,
    submissionDate
  } = params;

  const subject = `Grievance Lodged Successfully - ${trackingId}`;
  const previewText = `Your grievance #${trackingId} for ${categoryName} has been received and registered.`;
  const formattedDate = formatEmailDate(submissionDate);
  const formattedDue = formatEmailDate(slaDueAt);

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        ✓ Complaint Registered
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Grievance Received
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Thank you for reporting this issue. Your civic complaint has been registered in the municipal tracking system and queued for departmental assignment.
      </p>
    </div>

    <!-- Grievance Summary Card -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 20px 0; overflow: hidden;">
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b; width: 35%;">Tracking ID</td>
        <td style="padding: 12px 16px; font-size: 14px; font-weight: 700; color: #1e3a8a; font-family: monospace;">#${trackingId}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Category</td>
        <td style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #0f172a;">${categoryName}</td>
      </tr>
      ${departmentName ? `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Department</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${departmentName}</td>
      </tr>` : ''}
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Ward / Area</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${wardArea || 'Not specified'}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Submitted At</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Target SLA Resolution</td>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #b45309;">${formattedDue}</td>
      </tr>
    </table>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-top: 16px;">
      <div style="font-size: 12px; font-weight: 700; color: #334155; margin-bottom: 4px;">
        🔍 How to Track
      </div>
      <div style="font-size: 12px; color: #64748b; line-height: 1.5;">
        You can track the live status anytime on the portal using your Tracking ID <strong>#${trackingId}</strong> or by logging in to your Citizen Dashboard.
      </div>
    </div>
  `;

  const text = `Grievance Lodged Successfully!\n\nTracking ID: #${trackingId}\nCategory: ${categoryName}\nDepartment: ${departmentName || 'Municipal'}\nWard/Area: ${wardArea || 'General'}\nSubmitted: ${formattedDate}\nTarget SLA Resolution: ${formattedDue}\n\nTrack progress on the portal using Tracking ID #${trackingId}`;

  return sendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_SUBMITTED',
    trackingId
  });
}

// =========================================================================
// 3. SEND GRIEVANCE ASSIGNED EMAIL
// =========================================================================

export interface GrievanceAssignedEmailParams extends GrievanceEmailParams {
  officerName: string;
  officerMobile?: string;
  assignedDate?: string;
  assignmentDate?: string;
}

/**
 * Sends notification when an administrator assigns a field officer to inspect the grievance.
 */
export async function sendGrievanceAssignedEmail(params: GrievanceAssignedEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    officerName,
    officerMobile,
    assignedDate,
    assignmentDate
  } = params;

  const subject = `Officer Assigned to Grievance - ${trackingId}`;
  const previewText = `Municipal Officer ${officerName} has been assigned to your grievance #${trackingId}.`;
  const formattedDate = formatEmailDate(assignedDate || assignmentDate);

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        👤 Officer Assigned
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Field Officer Assigned
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        A municipal field officer has been assigned by the administration to inspect and resolve your grievance <strong>#${trackingId}</strong>.
      </p>
    </div>

    <!-- Officer Information Box -->
    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 18px 20px; margin: 20px 0;">
      <div style="font-size: 11px; font-weight: 700; color: #15803d; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">
        Assigned Municipal Officer
      </div>
      <div style="font-size: 16px; font-weight: 700; color: #14532d;">
        ${officerName}
      </div>
      ${officerMobile ? `
      <div style="font-size: 13px; color: #166534; margin-top: 4px;">
        📞 Contact: <strong>${officerMobile}</strong>
      </div>` : ''}
      <div style="font-size: 12px; color: #166534; margin-top: 4px;">
        Department: ${departmentName || 'Public Works'}
      </div>
    </div>

    <!-- Grievance Summary Table -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 20px 0; overflow: hidden;">
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b; width: 35%;">Tracking ID</td>
        <td style="padding: 12px 16px; font-size: 14px; font-weight: 700; color: #1e3a8a; font-family: monospace;">#${trackingId}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Category</td>
        <td style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #0f172a;">${categoryName}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Ward / Area</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${wardArea || 'Not specified'}</td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Assignment Date</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
    </table>
  `;

  const text = `Officer Assigned to Grievance #${trackingId}\n\nAssigned Officer: ${officerName}\nContact: ${officerMobile || 'Via Portal'}\nDepartment: ${departmentName || 'Municipal Dept'}\nAssigned Date: ${formattedDate}\n\nTrack progress on the portal using Tracking ID #${trackingId}`;

  return sendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_ASSIGNED',
    trackingId
  });
}

// =========================================================================
// 4. SEND GRIEVANCE STATUS UPDATE EMAIL
// =========================================================================

export interface GrievanceStatusEmailParams extends GrievanceEmailParams {
  status: string;
  remarks?: string;
  updatedDate?: string;
}

/**
 * Sends notification when a grievance status transitions (e.g. IN_PROGRESS, UNDER_REVIEW).
 */
export async function sendGrievanceStatusEmail(params: GrievanceStatusEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    status,
    remarks,
    updatedDate
  } = params;

  const displayStatus = status.replace(/_/g, ' ');
  const subject = `Grievance Status Update: ${displayStatus} - ${trackingId}`;
  const previewText = `Your grievance #${trackingId} status has changed to ${displayStatus}.`;
  const formattedDate = formatEmailDate(updatedDate);

  let statusBg = '#eff6ff';
  let statusColor = '#1d4ed8';
  let statusBorder = '#bfdbfe';

  if (status === 'IN_PROGRESS') {
    statusBg = '#fef3c7';
    statusColor = '#b45309';
    statusBorder = '#fde68a';
  } else if (status === 'RESOLVED') {
    statusBg = '#dcfce7';
    statusColor = '#15803d';
    statusBorder = '#bbf7d0';
  }

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: ${statusBg}; color: ${statusColor}; border: 1px solid ${statusBorder}; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        Status: ${displayStatus}
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Grievance Progress Update
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        There has been an update regarding your civic grievance <strong>#${trackingId}</strong>.
      </p>
    </div>

    <!-- Grievance Status Table -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 20px 0; overflow: hidden;">
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b; width: 35%;">Tracking ID</td>
        <td style="padding: 12px 16px; font-size: 14px; font-weight: 700; color: #1e3a8a; font-family: monospace;">#${trackingId}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Current Status</td>
        <td style="padding: 12px 16px;">
          <span style="display: inline-block; background-color: ${statusBg}; color: ${statusColor}; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; border: 1px solid ${statusBorder};">
            ${displayStatus}
          </span>
        </td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Category</td>
        <td style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #0f172a;">${categoryName}</td>
      </tr>
      ${departmentName ? `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Department</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${departmentName}</td>
      </tr>` : ''}
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Ward / Area</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${wardArea || 'Not specified'}</td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Update Date</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
      ${remarks ? `
      <tr style="border-top: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Officer Remarks</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a; font-style: italic; background-color: #fafaf9;">"${remarks}"</td>
      </tr>` : ''}
    </table>
  `;

  const text = `Grievance #${trackingId} Status Update: ${displayStatus}\n\nCategory: ${categoryName}\nDepartment: ${departmentName || 'Municipal Dept'}\nWard/Area: ${wardArea || 'General'}\nRemarks: ${remarks || 'Field action in progress'}\nDate: ${formattedDate}`;

  return sendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_STATUS',
    trackingId
  });
}

// =========================================================================
// 5. SEND GRIEVANCE RESOLVED EMAIL
// =========================================================================

export interface GrievanceResolvedEmailParams extends GrievanceEmailParams {
  resolutionNotes?: string;
  resolutionDate?: string;
}

/**
 * Sends celebratory notification when a grievance is officially marked as RESOLVED.
 */
export async function sendGrievanceResolvedEmail(params: GrievanceResolvedEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    resolutionNotes,
    resolutionDate
  } = params;

  const subject = `Grievance Resolved - ${trackingId}`;
  const previewText = `Your grievance #${trackingId} has been successfully resolved.`;
  const formattedDate = formatEmailDate(resolutionDate);

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        ✓ Issue Resolved
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Your Grievance Has Been Resolved!
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        We are pleased to inform you that your civic grievance <strong>#${trackingId}</strong> has been marked as <strong>RESOLVED</strong> by municipal authorities.
      </p>
    </div>

    <!-- Resolution Confirmation Banner -->
    <div style="background-color: #f0fdf4; border: 1px solid #86efac; border-radius: 12px; padding: 18px 20px; margin: 20px 0;">
      <div style="font-size: 12px; font-weight: 700; color: #166534; margin-bottom: 4px;">
        Resolution Summary
      </div>
      <div style="font-size: 14px; color: #14532d; line-height: 1.6;">
        ${resolutionNotes ? `"${resolutionNotes}"` : 'The assigned municipal officer completed the necessary rectification work on site.'}
      </div>
    </div>

    <!-- Details Grid -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 20px 0; overflow: hidden;">
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b; width: 35%;">Tracking ID</td>
        <td style="padding: 12px 16px; font-size: 14px; font-weight: 700; color: #1e3a8a; font-family: monospace;">#${trackingId}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Category</td>
        <td style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #0f172a;">${categoryName}</td>
      </tr>
      ${departmentName ? `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Department</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${departmentName}</td>
      </tr>` : ''}
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Ward / Area</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${wardArea || 'Not specified'}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Final Status</td>
        <td style="padding: 12px 16px;">
          <span style="display: inline-block; background-color: #dcfce7; color: #15803d; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; border: 1px solid #bbf7d0;">
            RESOLVED
          </span>
        </td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Resolution Date</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
    </table>

    <!-- Feedback Request Box -->
    <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin: 20px 0; text-align: center;">
      <div style="font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 4px;">
        ⭐ How was your resolution experience?
      </div>
      <div style="font-size: 12px; color: #64748b; line-height: 1.5;">
        Your feedback helps improve public civic operations. Please log in to rate the resolution quality and submit your citizen review.
      </div>
    </div>
  `;

  const text = `Grievance #${trackingId} has been RESOLVED!\n\nCategory: ${categoryName}\nDepartment: ${departmentName || 'Municipal Dept'}\nWard/Area: ${wardArea || 'General'}\nResolution: ${resolutionNotes || 'Rectified on site'}\nDate: ${formattedDate}\n\nPlease visit the portal to leave your feedback rating.`;

  return sendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_RESOLVED',
    trackingId
  });
}
