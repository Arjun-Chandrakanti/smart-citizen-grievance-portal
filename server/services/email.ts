import { Resend } from 'resend';

/**
 * Modern Transactional Email Service powered by Resend API.
 * Replaces legacy SMTP/Nodemailer with high-deliverability HTTP API delivery
 * modeled after modern consumer production apps (Swiggy, Zomato, Stripe).
 *
 * Requirements:
 * - RESEND_API_KEY environment variable (Backend-only, never exposed to client)
 * - Optional: RESEND_FROM_EMAIL (defaults to 'Smart Citizen Grievance Portal <onboarding@resend.dev>')
 */

const DEFAULT_FROM = 'Smart Citizen Grievance Portal <onboarding@resend.dev>';

/**
 * Returns the configured portal base URL for transactional CTAs.
 */
function getPortalUrl(): string {
  const url = process.env.APP_URL || '';
  if (url && url !== 'MY_APP_URL') {
    return url.replace(/\/$/, '');
  }
  return 'https://ais-dev-nuefynguxfua7by2hvurqr-791588418859.asia-east1.run.app';
}

/**
 * Returns a configured Resend SDK instance or null if unconfigured.
 * Lazy-initialized to prevent runtime crashes if API key is not yet set.
 */
export function getResendClient(): Resend | null {
  const apiKey = (process.env.RESEND_API_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  if (!apiKey) {
    return null;
  }
  return new Resend(apiKey);
}

/**
 * Checks whether the Resend API is configured with an API key.
 */
export function isResendConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim());
}

/**
 * Gets the sanitized 'From' header address.
 */
function getFromEmail(): string {
  const customFrom = (process.env.RESEND_FROM_EMAIL || '').trim().replace(/^['"]|['"]$/g, '');
  if (customFrom) {
    return customFrom;
  }
  return DEFAULT_FROM;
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
  isTestingRedirect: boolean;
  ownerEmail?: string;
  messageId?: string;
  error?: string;
}

let cachedOwnerEmail: string = (process.env.RESEND_TEST_RECIPIENT || 'chandrakantiarjun@gmail.com').trim();

/**
 * Dispatches an email via Resend API with comprehensive error handling and logging.
 * Handles Resend unverified domain sandbox restrictions gracefully by routing
 * test emails to the verified account owner so codes and alerts are delivered.
 * CRITICAL: Never logs OTP plaintext, passwords, or private keys.
 */
async function sendResendMail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  type: 'OTP' | 'GRIEVANCE_SUBMITTED' | 'GRIEVANCE_ASSIGNED' | 'GRIEVANCE_STATUS' | 'GRIEVANCE_RESOLVED';
  trackingId?: string;
}): Promise<EmailDispatchResult> {
  const { to, subject, html, text, type, trackingId } = params;
  const resend = getResendClient();

  if (!resend) {
    console.warn(`[Resend] RESEND_API_KEY is not configured. Email (${type}${trackingId ? ` - ${trackingId}` : ''}) to ${to} was not dispatched.`);
    return {
      success: false,
      deliveredTo: to,
      isTestingRedirect: false,
      error: 'RESEND_API_KEY is not configured in environment variables.'
    };
  }

  const from = getFromEmail();
  const isResendSandbox = from.includes('resend.dev') || from.includes('onboarding@');

  // Proactive sandbox dispatch: onboarding@resend.dev strictly prohibits external recipients.
  // Routing directly to the verified account prevents unnecessary 403 API errors and saves quota.
  if (isResendSandbox && cachedOwnerEmail && to.toLowerCase() !== cachedOwnerEmail.toLowerCase()) {
    try {
      const sandboxNoticeHtml = `
        <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
          <div style="font-size: 11px; font-weight: 700; color: #b45309; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 3px;">
            ⚠️ Resend Sandbox Mode Notice
          </div>
          <div style="font-size: 12px; color: #78350f; line-height: 1.5;">
            This email was generated for <strong>${to}</strong> (${type}).<br>
            Because your Resend account uses the sandbox domain (<code>onboarding@resend.dev</code>), Resend delivers testing emails to your verified account (<strong>${cachedOwnerEmail}</strong>).<br>
            <span style="font-size: 11px; color: #92400e;">(To send directly to external citizens and officers, verify a custom domain at <a href="https://resend.com/domains" target="_blank" style="color: #b45309; font-weight: 600;">resend.com/domains</a>).</span>
          </div>
        </div>
      `;

      const forwardHtml = html.replace('<!-- Hidden Preview Text -->', `<!-- Hidden Preview Text -->\n${sandboxNoticeHtml}`);
      const forwardText = `[Resend Sandbox Forward: Intended for ${to}, delivered to ${cachedOwnerEmail}]\n\n${text}`;
      const forwardSubject = `[Sandbox Test for ${to}] ${subject}`;

      const forwardResponse = await resend.emails.send({
        from,
        to: cachedOwnerEmail,
        subject: forwardSubject,
        html: forwardHtml,
        text: forwardText
      });

      if (forwardResponse.error) {
        console.warn(`[Resend Sandbox] Dispatch to ${cachedOwnerEmail} failed: ${forwardResponse.error.message}`);
        return {
          success: false,
          deliveredTo: cachedOwnerEmail,
          isTestingRedirect: true,
          ownerEmail: cachedOwnerEmail,
          error: forwardResponse.error.message
        };
      }

      const emailId = forwardResponse.data?.id || 'unknown';
      console.log(`[Resend Sandbox] Delivered ${type} email to verified account ${cachedOwnerEmail} (intended for ${to}). Message ID: ${emailId}`);
      return {
        success: true,
        deliveredTo: cachedOwnerEmail,
        isTestingRedirect: true,
        ownerEmail: cachedOwnerEmail,
        messageId: emailId
      };
    } catch (err: any) {
      console.warn(`[Resend Sandbox] Exception forwarding to ${cachedOwnerEmail}: ${err?.message || err}`);
      return {
        success: false,
        deliveredTo: cachedOwnerEmail,
        isTestingRedirect: true,
        ownerEmail: cachedOwnerEmail,
        error: err?.message || String(err)
      };
    }
  }

  try {
    const response = await resend.emails.send({
      from,
      to,
      subject,
      html,
      text
    });

    if (response.error) {
      const errorMsg = response.error.message || '';
      // Check if Resend rejected due to unverified domain sandbox (only sends to account owner on onboarding@resend.dev)
      const match = errorMsg.match(/only send testing emails to your own email address \(([^)]+)\)/i);
      const ownerAddress = (match && match[1]) ? match[1].trim() : cachedOwnerEmail;

      if (ownerAddress && ownerAddress.toLowerCase() !== to.toLowerCase()) {
        cachedOwnerEmail = ownerAddress;
        console.info(`[Resend Sandbox] Notice: Recipient ${to} is not verified in Resend. Forwarding ${type} to verified owner account (${ownerAddress}) per Resend sandbox policy.`);

        // Add sandbox advisory banner to the top of the email body
        const sandboxNoticeHtml = `
          <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
            <div style="font-size: 11px; font-weight: 700; color: #b45309; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 3px;">
              ⚠️ Resend Sandbox Mode Notice
            </div>
            <div style="font-size: 12px; color: #78350f; line-height: 1.5;">
              This email was generated for <strong>${to}</strong> (${type}).<br>
              Because your Resend account uses the sandbox domain (<code>onboarding@resend.dev</code>), Resend delivers testing emails to your verified account (<strong>${ownerAddress}</strong>).<br>
              <span style="font-size: 11px; color: #92400e;">(To send directly to any external address, verify a custom domain at <a href="https://resend.com/domains" target="_blank" style="color: #b45309; font-weight: 600;">resend.com/domains</a>).</span>
            </div>
          </div>
        `;

        const fallbackHtml = html.replace('<!-- Hidden Preview Text -->', `<!-- Hidden Preview Text -->\n${sandboxNoticeHtml}`);
        const fallbackText = `[Resend Sandbox Forward: Intended for ${to}, delivered to ${ownerAddress}]\n\n${text}`;
        const fallbackSubject = `[Sandbox Test for ${to}] ${subject}`;

        const fallbackResponse = await resend.emails.send({
          from,
          to: ownerAddress,
          subject: fallbackSubject,
          html: fallbackHtml,
          text: fallbackText
        });

        if (fallbackResponse.error) {
          console.warn(`[Resend Sandbox] Forward to ${ownerAddress} failed: ${fallbackResponse.error.message}`);
          return {
            success: false,
            deliveredTo: ownerAddress,
            isTestingRedirect: true,
            ownerEmail: ownerAddress,
            error: fallbackResponse.error.message
          };
        }

        const fallbackId = fallbackResponse.data?.id || 'unknown';
        console.log(`[Resend Sandbox] Delivered ${type} email to owner ${ownerAddress} (intended for ${to}). Message ID: ${fallbackId}`);
        return {
          success: true,
          deliveredTo: ownerAddress,
          isTestingRedirect: true,
          ownerEmail: ownerAddress,
          messageId: fallbackId
        };
      }

      console.warn(`[Resend] Dispatch failed for ${type} to ${to}: ${response.error.name} - ${response.error.message}`);
      return {
        success: false,
        deliveredTo: to,
        isTestingRedirect: false,
        error: response.error.message
      };
    }

    const emailId = response.data?.id || 'unknown';
    console.log(`[Resend] Successfully delivered ${type} email to ${to}. Message ID: ${emailId}`);
    return {
      success: true,
      deliveredTo: to,
      isTestingRedirect: false,
      messageId: emailId
    };
  } catch (err: any) {
    console.warn(`[Resend] Exception during email delivery (${type}) to ${to}: ${err?.message || err}`);
    return {
      success: false,
      deliveredTo: to,
      isTestingRedirect: false,
      error: err?.message || String(err)
    };
  }
}

// =========================================================================
// HTML TEMPLATE BUILDERS (Modern, high-polish Swiggy/Zomato style cards)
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
                Smart Citizen Grievance Redressal Portal
              </p>
              <p style="margin: 0 0 12px 0; font-size: 11px; color: #64748b; line-height: 1.5;">
                This is an automated transactional notification sent via the Resend delivery network.<br>
                Please do not reply directly to this email. For municipal support, log in to the portal.
              </p>
              <p style="margin: 0; font-size: 10px; color: #94a3b8;">
                &copy; ${currentYear} Smart Citizen Grievance Portal. All rights reserved.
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
// 1. SEND OTP EMAIL
// =========================================================================

/**
 * Sends a 6-digit login verification OTP via Resend.
 * Security: OTP plaintext is never logged to the server or database.
 */
export async function sendOtpEmail(
  email: string,
  otp: string,
  citizenName?: string
): Promise<EmailDispatchResult> {
  const recipientName = citizenName ? citizenName.trim() : 'Citizen';
  const subject = 'Your Smart Citizen Grievance Portal verification code';
  const previewText = `Your 6-digit verification code is ${otp}. Valid for 5 minutes.`;

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Verify Your Identity
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Hello <strong>${recipientName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        We received a request to sign in to your Smart Citizen Grievance Portal account. Use the one-time verification code below to complete your authentication.
      </p>
    </div>

    <!-- OTP Display Box (Swiggy/Zomato High-Impact Numeric Card) -->
    <div style="background: linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%); border: 2px dashed #93c5fd; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
      <div style="font-size: 11px; font-weight: 700; color: #1e40af; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;">
        One-Time Verification Code
      </div>
      <div style="font-family: 'Courier New', Courier, monospace, monospace; font-size: 38px; font-weight: 800; letter-spacing: 12px; color: #1e3a8a; line-height: 1.2; padding-left: 12px;">
        ${otp}
      </div>
      <div style="display: inline-block; background-color: #ffffff; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600; color: #1e40af; margin-top: 12px; border: 1px solid #bfdbfe;">
        ⏱️ This code expires in 5 minutes
      </div>
    </div>

    <!-- Security Warning -->
    <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
      <div style="font-size: 12px; font-weight: 700; color: #92400e; margin-bottom: 4px;">
        🛡️ Security Notice
      </div>
      <div style="font-size: 12px; color: #78350f; line-height: 1.5;">
        This code is single-use and will expire in 5 minutes. Never share this code with anyone, including portal officials or customer support staff. We will never call or message you asking for this OTP.
      </div>
    </div>

    <p style="margin: 16px 0 0 0; font-size: 12px; color: #64748b; line-height: 1.5;">
      If you did not initiate this login attempt, please disregard this email or review your account credentials immediately.
    </p>
  `;

  const text = `Your Smart Citizen Grievance Portal verification code is: ${otp}\n\nThis code expires in 5 minutes.\n\nSecurity notice: Do not share this code with anyone.`;

  return sendResendMail({
    to: email,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'OTP'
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
  submissionDate?: string;
  status?: string;
  remarks?: string;
}

/**
 * Sends confirmation email when a citizen registers a new grievance.
 */
export async function sendGrievanceSubmittedEmail(params: GrievanceEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    submissionDate,
    remarks
  } = params;

  const subject = `Grievance Submitted - ${trackingId}`;
  const previewText = `Your grievance #${trackingId} has been successfully registered.`;
  const formattedDate = formatEmailDate(submissionDate);

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: #dbeafe; color: #1e40af; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        Registration Acknowledged
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Grievance Successfully Registered
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Thank you for reporting this issue. Your civic grievance has been officially entered into the municipal redressal system. A nodal department officer will inspect and initiate action shortly.
      </p>
    </div>

    <!-- Grievance Metadata Summary Card -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin: 20px 0; overflow: hidden;">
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
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Current Status</td>
        <td style="padding: 12px 16px;">
          <span style="display: inline-block; background-color: #eff6ff; color: #2563eb; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; border: 1px solid #bfdbfe;">
            SUBMITTED
          </span>
        </td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Date & Time</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
      ${remarks ? `
      <tr style="border-top: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Description / Note</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #334155; font-style: italic;">"${remarks}"</td>
      </tr>` : ''}
    </table>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 16px; margin: 16px 0;">
      <div style="font-size: 12px; color: #166534; line-height: 1.5;">
        💡 <strong>Real-time Tracking:</strong> You can track the step-by-step progress and officer notes for #${trackingId} anytime on the portal dashboard.
      </div>
    </div>
  `;

  const text = `Grievance #${trackingId} Registered Successfully\n\nCitizen: ${citizenName}\nCategory: ${categoryName}\nDepartment: ${departmentName || 'Civic Services'}\nWard/Area: ${wardArea || 'General'}\nStatus: SUBMITTED\nDate: ${formattedDate}`;

  return sendResendMail({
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
  assignmentDate?: string;
}

/**
 * Sends notification email when an administrator assigns an officer to a grievance.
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
    assignmentDate,
    remarks
  } = params;

  const subject = `Grievance Assigned - ${trackingId}`;
  const previewText = `Officer ${officerName} has been assigned to grievance #${trackingId}.`;
  const formattedDate = formatEmailDate(assignmentDate);

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: #e0e7ff; color: #3730a3; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        Field Officer Assigned
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Officer Assigned to Your Grievance
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Your grievance <strong>#${trackingId}</strong> has been assigned to a designated municipal field officer for investigation and resolution.
      </p>
    </div>

    <!-- Assigned Officer Spotlight Box -->
    <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; border-radius: 8px; padding: 16px; margin: 20px 0;">
      <div style="font-size: 11px; font-weight: 700; color: #4338ca; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">
        Assigned Municipal Officer
      </div>
      <div style="font-size: 16px; font-weight: 700; color: #0f172a;">
        ${officerName}
      </div>
      <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
        ${departmentName ? `${departmentName} Department` : 'Civic Operations'}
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
      ${wardArea ? `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Ward / Area</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #0f172a;">${wardArea}</td>
      </tr>` : ''}
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Current Status</td>
        <td style="padding: 12px 16px;">
          <span style="display: inline-block; background-color: #eef2ff; color: #4f46e5; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; border: 1px solid #c7d2fe;">
            ASSIGNED
          </span>
        </td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Assignment Date</td>
        <td style="padding: 12px 16px; font-size: 12px; color: #475569;">${formattedDate}</td>
      </tr>
      ${remarks ? `
      <tr style="border-top: 1px solid #e2e8f0;">
        <td style="padding: 12px 16px; font-size: 12px; font-weight: 600; color: #64748b;">Remarks</td>
        <td style="padding: 12px 16px; font-size: 13px; color: #334155; font-style: italic;">"${remarks}"</td>
      </tr>` : ''}
    </table>
  `;

  const text = `Grievance #${trackingId} Assigned\n\nOfficer: ${officerName}\nCategory: ${categoryName}\nDepartment: ${departmentName || 'Municipal Dept'}\nWard/Area: ${wardArea || 'General'}\nStatus: ASSIGNED\nDate: ${formattedDate}`;

  return sendResendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_ASSIGNED',
    trackingId
  });
}

// =========================================================================
// 4. SEND GRIEVANCE STATUS EMAIL (e.g., IN_PROGRESS, ESCALATED, UNDER_REVIEW)
// =========================================================================

export interface GrievanceStatusEmailParams extends GrievanceEmailParams {
  updatedDate?: string;
}

/**
 * Sends notification when a grievance's status updates (e.g. IN PROGRESS, UNDER REVIEW).
 */
export async function sendGrievanceStatusEmail(params: GrievanceStatusEmailParams): Promise<EmailDispatchResult> {
  const {
    citizenEmail,
    citizenName,
    trackingId,
    categoryName,
    departmentName,
    wardArea,
    status = 'IN_PROGRESS',
    remarks,
    updatedDate
  } = params;

  const subject = `Grievance Update - ${trackingId}`;
  const displayStatus = status.replace(/_/g, ' ');
  const previewText = `Grievance #${trackingId} status has changed to ${displayStatus}.`;
  const formattedDate = formatEmailDate(updatedDate);

  const statusBg = status === 'IN_PROGRESS' ? '#fef3c7' : '#f1f5f9';
  const statusColor = status === 'IN_PROGRESS' ? '#b45309' : '#334155';
  const statusBorder = status === 'IN_PROGRESS' ? '#fde68a' : '#cbd5e1';

  const contentHtml = `
    <div style="margin-bottom: 20px;">
      <div style="display: inline-block; background-color: ${statusBg}; color: ${statusColor}; border: 1px solid ${statusBorder}; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px;">
        Status: ${displayStatus}
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0f172a;">
        Grievance Status Update
      </h2>
      <p style="margin: 0; font-size: 14px; color: #475569; line-height: 1.6;">
        Dear <strong>${citizenName}</strong>,
      </p>
      <p style="margin: 8px 0 0 0; font-size: 14px; color: #475569; line-height: 1.6;">
        There is a new update regarding your grievance <strong>#${trackingId}</strong>. Field operations are currently active.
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

  return sendResendMail({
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

  return sendResendMail({
    to: citizenEmail,
    subject,
    html: wrapEmailTemplate(contentHtml, previewText),
    text,
    type: 'GRIEVANCE_RESOLVED',
    trackingId
  });
}
