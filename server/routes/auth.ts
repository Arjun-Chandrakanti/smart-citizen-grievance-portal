import { Router } from 'express';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db, resolveAccountStatus } from '../db.ts';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  authMiddleware,
  SUPABASE_AUTH_MANAGED_SENTINEL,
  type AuthenticatedRequest
} from '../auth.ts';
import { getSupabaseServerConfig } from '../config.ts';
import type { UserRole } from '../../src/types.ts';

const router = Router();

const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Returns canonical application URL for email confirmation redirects.
 * 1. Checks incoming request origin / forwarded headers dynamically (works in preview, dev, and production without custom deploy URL)
 * 2. Falls back to APP_URL environment variable if set
 * 3. Defaults to http://localhost:3000
 */
export function getAppUrl(req?: any): string {
  if (req) {
    const origin = req.headers?.['origin'];
    if (origin && origin !== 'null') {
      return String(origin).replace(/\/$/, '');
    }
    const forwardedProto = req.headers?.['x-forwarded-proto'];
    const forwardedHost = req.headers?.['x-forwarded-host'];
    if (forwardedProto && forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, '');
    }
    const host = req.get?.('host');
    if (host) {
      const proto = req.headers?.['x-forwarded-proto'] || req.protocol || 'http';
      return `${proto}://${host}`.replace(/\/$/, '');
    }
  }
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl;
  }
  return 'http://localhost:3000';
}

// Initialize Supabase Auth clients via centralized server config
const { url: supabaseUrl, anonKey: supabaseAnonKey, serviceRoleKey: supabaseServiceKey } = getSupabaseServerConfig();

// Public client for user-level Auth flows (Sign Up, Resend, Password Login)
const supabaseAuth = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

// Admin client strictly for backend privileged user management (service role key only)
const supabaseAdmin = (supabaseUrl && supabaseServiceKey)
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

console.log('🔐 Supabase Auth initialized in auth router:');
console.log(`   - Has Anon Key: ${Boolean(supabaseAnonKey)}`);
console.log(`   - Has Service Role Key: ${Boolean(supabaseServiceKey)}`);

/**
 * STEP 1 & 2: Citizen Registration - Enter Email & Send Verification
 * Uses strictly Supabase Auth built-in email service for email confirmation.
 * The email contains the official {{ .ConfirmationURL }}.
 * Does not show 'Verification email sent' unless the Supabase request actually succeeds.
 * If Supabase rejects the email due to rate limiting or unauthorized address, displays actual error clearly.
 */
router.post('/register-email', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    // Check if account already exists in profiles table
    const existing = await db.findProfileByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ 
        error: 'Email is already registered. Please log in instead.' 
      });
    }

    if (!supabaseAuth) {
      return res.status(500).json({
        error: 'Supabase Auth client is not initialized.'
      });
    }

    const appUrl = getAppUrl(req);
    // Official Supabase email redirect target pointing back to portal verification handler
    const emailRedirectTo = `${appUrl}/?action=verify-email&email=${encodeURIComponent(cleanEmail)}`;

    // Generate secure temporary random password for initial Supabase Auth user record
    const tempAuthPassword = `CivicPortal!${crypto.randomBytes(16).toString('hex')}`;

    console.log(`[Supabase Auth] Requesting built-in confirmation email for ${cleanEmail}...`);
    console.log(`[Supabase Auth] emailRedirectTo: ${emailRedirectTo}`);

    // Call Supabase Auth built-in email service
    const { data: supaData, error: supaError } = await supabaseAuth.auth.signUp({
      email: cleanEmail,
      password: tempAuthPassword,
      options: {
        emailRedirectTo
      }
    });

    if (supaError) {
      console.warn('[Supabase Auth signUp Notice]:', supaError.message);

      // If user already exists in auth.users, trigger Supabase built-in resend
      if (
        supaError.message?.toLowerCase().includes('already registered') ||
        supaError.message?.toLowerCase().includes('identity already exists') ||
        supaError.message?.toLowerCase().includes('already exists')
      ) {
        console.log(`[Supabase Auth] Resending confirmation email to ${cleanEmail}...`);
        const { error: resendError } = await supabaseAuth.auth.resend({
          type: 'signup',
          email: cleanEmail,
          options: {
            emailRedirectTo
          }
        });

        if (resendError) {
          console.warn('[Supabase Auth resend Notice]:', resendError.message);
          return res.status(resendError.status || 400).json({
            error: resendError.message || 'Supabase Auth could not send verification email.',
            code: (resendError as any).code
          });
        }
      } else {
        console.warn('[Supabase Auth signUp Notice]:', supaError.message);
        return res.status(supaError.status || 400).json({
          error: supaError.message || 'Supabase Auth failed to send verification email.',
          code: (supaError as any).code
        });
      }
    } else if (supaData?.user && Array.isArray(supaData.user.identities) && supaData.user.identities.length === 0) {
      // Supabase returns empty identities array when user already exists in auth.users
      console.log(`[Supabase Auth] User exists with empty identities, triggering resend for ${cleanEmail}...`);
      const { error: resendError } = await supabaseAuth.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo
        }
      });

      if (resendError) {
        console.warn('[Supabase Auth identities resend Notice]:', resendError.message);
        return res.status(resendError.status || 400).json({
          error: resendError.message || 'Supabase Auth could not send verification email.',
          code: (resendError as any).code
        });
      }
    }

    // Supabase request succeeded! Generate internal registration token to track flow
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.storeRegistrationVerification(cleanEmail, token, expiresAt);

    return res.status(200).json({
      success: true,
      message: `Verification email dispatched via Supabase built-in service to ${cleanEmail}. Please check your inbox and click 'Click to Verify Email'.`,
      email: cleanEmail,
      token
    });
  } catch (err: any) {
    console.warn('[Register Email Notice]:', err.message || err);
    return res.status(500).json({
      error: err.message || 'Unable to process email verification with Supabase.'
    });
  }
});

/**
 * STEP 3: Verify Registration Token from Email Link
 * Validates the token against the database, marks email as verified,
 * and allows moving to Step 4 (registration details).
 */
router.post('/verify-registration-token', async (req, res) => {
  try {
    const { token } = req.body;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'Verification token is required.' });
    }

    const result = await db.verifyRegistrationToken(token);
    if (!result.success) {
      return res.status(400).json({ error: result.error || 'Invalid or expired verification link.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully.',
      email: result.email,
      token: token.trim()
    });
  } catch (err: any) {
    console.error('[Verify Registration Token Error]:', err);
    return res.status(500).json({ error: 'Failed to verify email address.' });
  }
});

/**
 * Polling endpoint to check if an email or token has been verified
 */
router.get('/registration-status', async (req, res) => {
  try {
    const token = (req.query.token as string) || '';
    const email = (req.query.email as string) || '';

    if (!token && !email) {
      return res.status(400).json({ error: 'Token or email is required.' });
    }

    const status = await db.getRegistrationVerificationStatus(token || email);
    if (status) {
      return res.json({
        isVerified: status.isVerified,
        email: status.email,
        ...(status.isVerified ? { token: status.token } : {})
      });
    }

    // Also check if user profile is already verified or user is confirmed in Supabase
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    if (cleanEmail) {
      const prof = await db.findProfileByEmail(cleanEmail);
      if (prof && prof.isEmailVerified && prof.isActive) {
        return res.json({
          isVerified: true,
          email: prof.email
        });
      }

      if (supabaseAdmin) {
        try {
          const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
          const supaUser = users?.find(u => u.email?.toLowerCase() === cleanEmail);
          if (supaUser && (supaUser.email_confirmed_at || supaUser.confirmed_at)) {
            return res.json({
              isVerified: true,
              email: cleanEmail
            });
          }
        } catch {}
      }
    }

    return res.status(404).json({ error: 'No active registration verification found.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to check verification status.' });
  }
});

/**
 * Citizen Registration: Create Account & Request Supabase Auth Email Verification
 * Passes the entered email and user's password directly to Supabase Auth.
 * Verification email contains official confirmation redirect pointing back to portal.
 * Profile remains pending/unverified until email confirmation is completed.
 */
router.post('/register', async (req, res) => {
  try {
    const { 
      fullName, 
      email, 
      password, 
      confirmPassword, 
      mobile, 
      address,
      registrationToken 
    } = req.body;

    if (!fullName || !email || !password || !mobile) {
      return res.status(400).json({ 
        error: 'Full Name, Email Address, Phone Number, and Password are required.' 
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const cleanMobile = mobile.trim().replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      return res.status(400).json({ 
        error: 'Please enter a valid 10-digit phone number.' 
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ 
        error: 'Password and Confirm Password do not match.' 
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        error: 'Password must be at least 6 characters long.' 
      });
    }

    // Check if account already exists in profiles table
    const existing = await db.findProfileByEmail(cleanEmail);
    if (existing) {
      const existingStatus = resolveAccountStatus(existing);
      if (existingStatus === 'SUSPENDED') {
        return res.status(403).json({
          error: 'Account suspended or access restricted. Please contact the portal administrator.',
          accountStatus: 'SUSPENDED'
        });
      }
      if (existingStatus === 'REJECTED') {
        return res.status(403).json({
          error: 'Your previous registration for this email was rejected. Please contact the portal administrator.',
          accountStatus: 'REJECTED'
        });
      }
      if (existing.isEmailVerified && existing.isActive) {
        return res.status(409).json({
          error: 'Email is already registered. Please log in instead.',
          accountStatus: existingStatus
        });
      }
    }

    // CASE A: User has an already-verified registrationToken completing profile
    if (registrationToken && typeof registrationToken === 'string') {
      const isVerifiedInDb = await db.validateAndConsumeRegistrationToken(registrationToken, cleanEmail);
      if (isVerifiedInDb) {
        const newId = existing?.id || crypto.randomUUID();
        const passwordHash = hashPassword(password);
        const now = new Date().toISOString();

        await db.createProfile({
          id: newId,
          email: cleanEmail,
          passwordHash,
          fullName: fullName.trim(),
          mobile: cleanMobile,
          address: address ? address.trim() : '',
          role: 'CITIZEN', // STRICT CITIZEN ROLE ONLY
          isActive: true,
          isEmailVerified: true,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: now,
          createdAt: now
        });

        await db.removePendingRegistration(cleanEmail);

        return res.status(201).json({
          success: true,
          accountStatus: 'ACTIVE',
          isEmailVerified: true,
          isActive: true,
          message: 'Account created successfully! Email verified successfully. Account active — you can now log in.',
          email: cleanEmail
        });
      }
    }

    // CASE B: Standard Sign-Up Flow — Pass entered email & password to Supabase Auth
    if (!supabaseAuth) {
      return res.status(500).json({
        error: 'Supabase Auth client is not initialized.'
      });
    }

    const appUrl = getAppUrl(req);
    const emailRedirectTo = `${appUrl}/?action=verify-email&email=${encodeURIComponent(cleanEmail)}`;

    console.log('[Auth /register] signUp called for email:', cleanEmail);
    console.log('[Auth /register] redirectUrl:', emailRedirectTo);

    const { data: supaData, error: supaError } = await supabaseAuth.auth.signUp({
      email: cleanEmail,
      password, // The citizen's actual entered password
      options: {
        data: {
          full_name: fullName.trim(),
          mobile: cleanMobile,
          address: address ? address.trim() : '',
          role: 'CITIZEN'
        },
        emailRedirectTo
      }
    });

    // Step 5: Temporary developer logging (safe info only)
    console.log('[Auth /register] Supabase Auth signUp response:', {
      hasData: Boolean(supaData),
      hasUser: Boolean(supaData?.user),
      userIdExists: Boolean(supaData?.user?.id),
      userEmail: supaData?.user?.email || null,
      hasSession: Boolean(supaData?.session),
      error: supaError ? {
        message: supaError.message,
        status: supaError.status,
        code: (supaError as any).code
      } : null
    });

    if (supaError) {
      console.warn('[Supabase Auth signUp Error]:', {
        message: supaError.message,
        status: supaError.status,
        code: (supaError as any).code
      });

      // If user already exists in auth.users, trigger Supabase built-in resend
      if (
        supaError.message?.toLowerCase().includes('already registered') ||
        supaError.message?.toLowerCase().includes('identity already exists') ||
        supaError.message?.toLowerCase().includes('already exists')
      ) {
        console.log(`[Supabase Auth] Resending confirmation email to ${cleanEmail}...`);
        const { error: resendError } = await supabaseAuth.auth.resend({
          type: 'signup',
          email: cleanEmail,
          options: {
            emailRedirectTo
          }
        });

        if (resendError) {
          console.warn('[Supabase Auth resend Error]:', {
            message: resendError.message,
            status: resendError.status,
            code: (resendError as any).code
          });
          return res.status(resendError.status || 400).json({
            error: resendError.message || 'Supabase Auth could not send verification email.',
            code: (resendError as any).code
          });
        }
      } else {
        return res.status(supaError.status || 400).json({
          error: supaError.message || 'Supabase Auth failed to send verification email.',
          code: (supaError as any).code
        });
      }
    } else if (supaData?.user && Array.isArray(supaData.user.identities) && supaData.user.identities.length === 0) {
      // Supabase returns empty identities array when user already exists in auth.users
      console.log(`[Supabase Auth] User exists with empty identities, triggering resend for ${cleanEmail}...`);
      const { error: resendError } = await supabaseAuth.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo
        }
      });

      if (resendError) {
        console.warn('[Supabase Auth identities resend Error]:', {
          message: resendError.message,
          status: resendError.status,
          code: (resendError as any).code
        });
        return res.status(resendError.status || 400).json({
          error: resendError.message || 'Supabase Auth could not send verification email.',
          code: (resendError as any).code
        });
      }
    }

    // Step 10: Verify the Supabase Auth response. If data.user === null or error !== null, treat registration as failed!
    if (!supaData?.user || !supaData.user.id) {
      console.warn('[Supabase Auth signUp Notice]: data.user is null or missing ID after signUp');
      return res.status(400).json({
        error: 'Supabase Auth did not create a user record. Registration failed.'
      });
    }

    // Step 9: Supabase Auth signUp strictly succeeded! Now create the corresponding pending registration record
    const authUserId = supaData.user.id;
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const passwordHash = hashPassword(password);

    await db.storePendingRegistration({
      id: authUserId,
      email: cleanEmail,
      passwordHash,
      fullName: fullName.trim(),
      mobile: cleanMobile,
      address: address ? address.trim() : '',
      token,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString()
    });
    await db.storeRegistrationVerification(cleanEmail, token, expiresAt);

    return res.status(200).json({
      success: true,
      accountStatus: 'PENDING_VERIFICATION',
      isEmailVerified: false,
      isActive: false,
      message: `Account created successfully. Verification email sent to ${cleanEmail}. Email verification pending — please check your inbox and click the verification link.`,
      email: cleanEmail,
      token
    });

  } catch (err: any) {
    console.error('[Registration Exception]:', err);
    return res.status(500).json({ 
      error: err.message || 'Unable to process registration. Please try again.',
      details: err.message 
    });
  }
});

/**
 * Resend Verification Email
 */
router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const appUrl = getAppUrl(req);
    
    // Check existing account status before resending
    const existing = await db.findProfileByEmail(cleanEmail);
    if (existing) {
      const existingStatus = resolveAccountStatus(existing);
      if (existingStatus === 'SUSPENDED') {
        return res.status(403).json({
          error: 'Account suspended or access restricted. Please contact the portal administrator.',
          accountStatus: 'SUSPENDED'
        });
      }
      if (existingStatus === 'REJECTED') {
        return res.status(403).json({
          error: 'Your account registration has been rejected. Please contact the portal administrator.',
          accountStatus: 'REJECTED'
        });
      }
      if (existing.isEmailVerified && existing.isActive) {
        return res.status(400).json({ 
          error: 'This account email is already verified. You can sign in immediately.',
          accountStatus: existingStatus
        });
      }
    }

    if (!supabaseAuth) {
      return res.status(500).json({ error: 'Supabase Auth is not initialized.' });
    }

    const emailRedirectTo = `${appUrl}/?action=verify-email&email=${encodeURIComponent(cleanEmail)}`;

    let pending = await db.findPendingRegistrationByEmail(cleanEmail);
    let token = pending?.token;
    if (!token) {
      token = crypto.randomBytes(32).toString('hex');
    }

    if (pending) {
      pending.token = token;
      await db.storePendingRegistration(pending);
    }
    await db.storeRegistrationVerification(cleanEmail, token, new Date(Date.now() + 24 * 60 * 60 * 1000));

    const { error: resendError } = await supabaseAuth.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo
      }
    });

    if (resendError) {
      console.warn('[Supabase Auth resend Notice]:', resendError.message);
      return res.status(resendError.status || 400).json({
        error: resendError.message || 'Supabase Auth could not send verification email.',
        code: (resendError as any).code
      });
    }

    return res.json({
      success: true,
      message: `Verification email resent to ${cleanEmail}. Please check your inbox.`,
      email: cleanEmail,
      token,
      cooldownSeconds: RESEND_COOLDOWN_SECONDS
    });
  } catch (err: any) {
    console.error('[Resend Verification Exception]:', err);
    return res.status(500).json({ 
      error: 'Unable to send verification email. Please try again.',
      details: err.message 
    });
  }
});

/**
 * Verify Email Address via Supabase Token, Hash, or Direct Verification
 * Once opened, the newly registered account is created and activated!
 */
router.post('/verify-email', async (req, res) => {
  try {
    const { token, token_hash, type, email, userId } = req.body;
    
    // 1. Check Citizen Email-First Registration Verification Token
    if (token && typeof token === 'string' && !token.includes('@')) {
      const cleanToken = token.trim();
      const regRes = await db.verifyRegistrationToken(cleanToken);
      if (regRes.success) {
        return res.json({
          success: true,
          isRegistrationVerification: true,
          message: 'Email verified successfully.',
          email: regRes.email,
          token: cleanToken
        });
      }

      // Check legacy Pending Registration by Token
      const pending = await db.findPendingRegistrationByToken(cleanToken);
      if (pending) {
        const isExpired = new Date(pending.expiresAt).getTime() < Date.now();
        if (isExpired) {
          return res.status(400).json({
            error: 'Verification link has expired. Please register again.'
          });
        }

        // CREATE NEWLY REGISTERED ACCOUNT IN DATABASE (preserve SUSPENDED/REJECTED if profile already exists)
        const existingProf = await db.findProfileByEmail(pending.email);
        if (existingProf) {
          const existingStatus = resolveAccountStatus(existingProf);
          if (existingStatus === 'SUSPENDED' || existingStatus === 'REJECTED') {
            await db.verifyUserProfileEmail(existingProf.id);
            await db.removePendingRegistration(cleanToken);
            return res.status(403).json({
              success: false,
              isEmailVerified: true,
              accountStatus: existingStatus,
              error: existingStatus === 'SUSPENDED'
                ? 'Email verified successfully, but your account is suspended or access is restricted.'
                : 'Email verified successfully, but your account registration was rejected.',
              email: existingProf.email
            });
          }
        }

        const now = new Date().toISOString();
        const newProfile = await db.createProfile({
          id: pending.id,
          email: pending.email,
          passwordHash: pending.passwordHash,
          fullName: pending.fullName,
          mobile: pending.mobile,
          address: pending.address || '',
          role: 'CITIZEN',
          isActive: true,
          isEmailVerified: true,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: now,
          createdAt: now
        });

        await db.removePendingRegistration(cleanToken);

        return res.json({
          success: true,
          isEmailVerified: true,
          accountStatus: 'ACTIVE',
          message: 'Email verified successfully! Your account is active. You can now log in.',
          email: newProfile.email
        });
      }
    }

    // 2. Supabase token_hash verification
    if (token_hash && supabaseAuth) {
      const { data, error } = await supabaseAuth.auth.verifyOtp({
        token_hash,
        type: (type as any) || 'signup'
      });

      if (!error && data?.user) {
        const uEmail = data.user.email?.toLowerCase().trim();
        let finalStatus = 'ACTIVE';
        if (uEmail) {
          const existingProf = await db.findProfileByEmail(uEmail);
          const pending = await db.findPendingRegistrationByEmail(uEmail);
          if (existingProf && (resolveAccountStatus(existingProf) === 'SUSPENDED' || resolveAccountStatus(existingProf) === 'REJECTED')) {
            const verified = await db.verifyUserProfileEmail(existingProf.id);
            finalStatus = verified ? resolveAccountStatus(verified) : resolveAccountStatus(existingProf);
            if (pending) await db.removePendingRegistration(pending.token);
            return res.status(403).json({
              success: false,
              isEmailVerified: true,
              accountStatus: finalStatus,
              error: finalStatus === 'SUSPENDED'
                ? 'Email verified successfully, but your account is suspended or access is restricted.'
                : 'Email verified successfully, but your account registration was rejected.',
              email: data.user.email
            });
          } else if (pending) {
            const now = new Date().toISOString();
            await db.createProfile({
              id: data.user.id || pending.id,
              email: pending.email,
              passwordHash: pending.passwordHash,
              fullName: pending.fullName,
              mobile: pending.mobile,
              address: pending.address || '',
              role: 'CITIZEN',
              isActive: true,
              isEmailVerified: true,
              accountStatus: 'ACTIVE',
              emailVerifiedAt: now,
              createdAt: now
            });
            await db.removePendingRegistration(pending.token);
          } else {
            const v1 = await db.verifyUserProfileEmail(data.user.id);
            const v2 = await db.verifyUserProfileEmailByEmail(uEmail);
            const updated = v1 || v2;
            if (updated) finalStatus = resolveAccountStatus(updated);
          }
        }
        return res.json({
          success: true,
          isEmailVerified: true,
          accountStatus: finalStatus,
          message: 'Email verified successfully! Your account is active. You can now log in.',
          email: data.user.email
        });
      }
    }

    // 3. Verification by Email — STRICTLY requires Supabase Auth confirmation (Bearer session token or admin lookup)
    const targetEmail = email || (token && typeof token === 'string' && token.includes('@') ? token.trim().toLowerCase() : undefined);
    if (targetEmail) {
      const cleanEmail = targetEmail.trim().toLowerCase();
      let isConfirmedBySupabase = false;
      let supaUser: any = null;

      // 3a. Verify via caller's Supabase Auth Bearer access token (cryptographically signed by Supabase)
      const authHeader = req.headers.authorization;
      const supaAccessToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (supaAccessToken && supabaseAuth) {
        try {
          const { data: userData, error: userErr } = await supabaseAuth.auth.getUser(supaAccessToken);
          if (
            !userErr &&
            userData?.user?.email?.toLowerCase().trim() === cleanEmail &&
            Boolean(userData.user.email_confirmed_at || (userData.user as any).confirmed_at)
          ) {
            isConfirmedBySupabase = true;
            supaUser = userData.user;
          }
        } catch {}
      }

      // 3b. Or verify directly via server-side Supabase Auth admin client (service role key)
      if (!isConfirmedBySupabase && supabaseAdmin) {
        try {
          const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
          const matched = users?.find(u => u.email?.toLowerCase() === cleanEmail);
          if (matched && (matched.email_confirmed_at || matched.confirmed_at)) {
            isConfirmedBySupabase = true;
            supaUser = matched;
          }
        } catch (e) {
          console.warn('[Supabase auth check in verify-email notice]:', e);
        }
      }

      if (!isConfirmedBySupabase) {
        return res.status(403).json({
          success: false,
          isVerified: false,
          accountStatus: 'PENDING_VERIFICATION',
          error: 'Email verification pending. Please click the verification link sent to your email by Supabase Auth.',
          email: cleanEmail
        });
      }

      // Supabase Auth has confirmed this email! Sync profile safely without overriding SUSPENDED/REJECTED.
      const pending = await db.findPendingRegistrationByEmail(cleanEmail);
      if (pending) {
        const existingProf = await db.findProfileByEmail(cleanEmail);
        if (existingProf && (existingProf.accountStatus === 'SUSPENDED' || existingProf.accountStatus === 'REJECTED')) {
          await db.verifyUserProfileEmail(existingProf.id);
          await db.removePendingRegistration(pending.token);
          return res.status(403).json({
            success: false,
            isEmailVerified: true,
            accountStatus: existingProf.accountStatus,
            error: existingProf.accountStatus === 'SUSPENDED'
              ? 'Email verified successfully, but your account is suspended or access is restricted.'
              : 'Email verified successfully, but your account registration was rejected.',
            email: cleanEmail
          });
        }

        const newProfile = await db.createProfile({
          id: supaUser?.id || pending.id,
          email: pending.email,
          passwordHash: pending.passwordHash,
          fullName: pending.fullName,
          mobile: pending.mobile,
          address: pending.address || '',
          role: 'CITIZEN',
          isActive: true,
          isEmailVerified: true,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        });
        await db.removePendingRegistration(pending.token);
        return res.json({
          success: true,
          accountStatus: 'ACTIVE',
          isEmailVerified: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: newProfile.email
        });
      }

      let prof = await db.findProfileByEmail(cleanEmail);
      if (!prof && supaUser) {
        const meta: any = supaUser.user_metadata || {};
        prof = await db.createProfile({
          id: supaUser.id,
          email: cleanEmail,
          passwordHash: SUPABASE_AUTH_MANAGED_SENTINEL,
          fullName: meta.full_name || 'Citizen User',
          mobile: meta.mobile || '',
          address: meta.address || '',
          role: 'CITIZEN',
          isActive: true,
          isEmailVerified: true,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        });
      } else if (prof) {
        prof = await db.verifyUserProfileEmail(prof.id);
      }

      const finalStatus = prof ? resolveAccountStatus(prof) : 'EMAIL_VERIFIED';
      if (finalStatus === 'SUSPENDED' || finalStatus === 'REJECTED') {
        return res.status(403).json({
          success: false,
          isEmailVerified: true,
          accountStatus: finalStatus,
          error: finalStatus === 'SUSPENDED'
            ? 'Email verified successfully, but your account is suspended or access is restricted.'
            : 'Email verified successfully, but your account registration was rejected.',
          email: cleanEmail
        });
      }

      return res.json({
        success: true,
        isEmailVerified: true,
        accountStatus: finalStatus,
        message: 'Email verified successfully! Your account is active. You can now log in.',
        email: cleanEmail
      });
    }

    // 4. Stored verification token check
    if (token) {
      const cleanToken = String(token).trim();
      const tokenRecord = await db.findVerificationToken(cleanToken);
      if (tokenRecord) {
        await db.markVerificationTokenUsed(tokenRecord.id);
        const verified = await db.verifyUserProfileEmail(tokenRecord.userId) || 
                         await db.verifyUserProfileEmailByEmail(tokenRecord.email);
        if (verified) {
          return res.json({
            success: true,
            message: 'Email verified successfully! Your account is now active. You can now log in.',
            email: verified.email
          });
        }
      }
    }

    const targetId = userId || (token && typeof token === 'string' && !token.includes('@') ? token : undefined);
    if (targetId) {
      const verified = await db.verifyUserProfileEmail(targetId);
      if (verified) {
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: verified.email
        });
      }
    }

    return res.status(400).json({ 
      error: 'Invalid verification link. Please check your email or request a new verification link.' 
    });
  } catch (err: any) {
    console.error('[Verify Email Exception]:', err);
    return res.status(500).json({ error: 'Failed to verify email address. Please try again.' });
  }
});

/**
 * Normal Password Login: Citizen, Officer, Admin with role verification
 * Constraint: A user whose email has not been verified is BLOCKED from accessing the application.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password, requestedRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const validRoles: UserRole[] = ['CITIZEN', 'OFFICER', 'ADMIN'];
    if (requestedRole && !validRoles.includes(requestedRole)) {
      return res.status(400).json({ error: 'Invalid login role specified.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check with Supabase Auth if available
    let supaUserConfirmed = false;
    let supaUserId: string | undefined;
    let supaUserMetadata: any = undefined;
    let supaLoginSuccess = false;

    if (supabaseAuth) {
      const { data: supaLogin, error: supaLoginErr } = await supabaseAuth.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (supaLoginErr) {
        console.warn(`[Supabase Auth Login notice for ${cleanEmail}]:`, supaLoginErr.message);
        
        // Check if unconfirmed
        if (
          supaLoginErr.message?.toLowerCase().includes('email not confirmed') ||
          (supaLoginErr.status === 400 && supaLoginErr.message?.includes('Email not confirmed'))
        ) {
          return res.status(403).json({ 
            error: 'Email verification pending. Please verify your email address before logging in.',
            isUnverified: true,
            accountStatus: 'PENDING_VERIFICATION',
            email: cleanEmail
          });
        }
      } else if (supaLogin?.user) {
        supaLoginSuccess = true;
        supaUserConfirmed = !!(supaLogin.user.confirmed_at || (supaLogin.user as any).email_confirmed_at);
        supaUserId = supaLogin.user.id;
        supaUserMetadata = supaLogin.user.user_metadata;
        if (supaUserId && supaUserConfirmed) {
          await db.verifyUserProfileEmail(supaUserId);
        }
      }
    }

    // Constraint: Check pending registration
    const pending = await db.findPendingRegistrationByEmail(cleanEmail);
    if (pending) {
      if (supaLoginSuccess && supaUserConfirmed && supaUserId) {
        // Check if an existing profile is already SUSPENDED or REJECTED before activating
        const existingProf = await db.findProfileByEmail(cleanEmail);
        const existingStatus = existingProf ? resolveAccountStatus(existingProf) : null;
        if (existingProf && (existingStatus === 'SUSPENDED' || existingStatus === 'REJECTED')) {
          await db.verifyUserProfileEmail(existingProf.id);
          await db.removePendingRegistration(pending.token);
        } else {
          const now = new Date().toISOString();
          await db.createProfile({
            id: supaUserId,
            email: cleanEmail,
            passwordHash: hashPassword(password),
            fullName: pending.fullName || supaUserMetadata?.full_name || 'Citizen User',
            mobile: pending.mobile || supaUserMetadata?.mobile || '',
            address: pending.address || supaUserMetadata?.address || '',
            role: 'CITIZEN',
            isActive: true,
            isEmailVerified: true,
            accountStatus: 'ACTIVE',
            emailVerifiedAt: now,
            createdAt: now
          });
          await db.removePendingRegistration(pending.token);
        }
      } else {
        return res.status(403).json({ 
          error: 'Email verification pending. Please verify your email address before logging in.',
          isUnverified: true,
          accountStatus: 'PENDING_VERIFICATION',
          email: cleanEmail
        });
      }
    }

    // Only sync email verification when Supabase Auth actually succeeded AND confirmed the email
    const existingProfileCheck = await db.findProfileByEmail(cleanEmail);
    if (existingProfileCheck && existingProfileCheck.isEmailVerified === false && supaLoginSuccess && supaUserConfirmed) {
      await db.verifyUserProfileEmailByEmail(cleanEmail);
    }

    // 2. Fetch profile from database (or sync from Supabase authenticated user)
    let user = await db.findProfileByEmail(cleanEmail);
    if (!user && supaLoginSuccess && supaUserId && supaUserConfirmed) {
      const now = new Date().toISOString();
      user = await db.createProfile({
        id: supaUserId,
        email: cleanEmail,
        passwordHash: hashPassword(password),
        fullName: supaUserMetadata?.full_name || 'Citizen User',
        mobile: supaUserMetadata?.mobile || '',
        address: supaUserMetadata?.address || '',
        role: (supaUserMetadata?.role as UserRole) || 'CITIZEN',
        isActive: true,
        isEmailVerified: true,
        accountStatus: 'ACTIVE',
        emailVerifiedAt: now,
        createdAt: now
      });
    }

    if (!user) {
      return res.status(401).json({ 
        error: 'No account found with this email. Please check your credentials or click Register to create an account.' 
      });
    }

    let isPasswordValid = verifyPassword(password, user.passwordHash);
    // If Supabase Auth successfully authenticated this user (e.g. after Supabase password reset), sync profile hash
    if (!isPasswordValid && supaLoginSuccess) {
      const newHash = hashPassword(password);
      await db.updateProfilePassword(user.id, newHash).catch(() => {});
      isPasswordValid = true;
    }

    if (!isPasswordValid) {
      return res.status(401).json({ 
        error: 'Incorrect password. Please verify and try again.' 
      });
    }

    // Enforce account status strictly on the server (never rely on frontend labels)
    const accountStatus = resolveAccountStatus(user);

    if (accountStatus === 'SUSPENDED') {
      return res.status(403).json({
        error: 'Account suspended or access restricted. Please contact the portal administrator.',
        accountStatus: 'SUSPENDED'
      });
    }

    if (accountStatus === 'REJECTED') {
      return res.status(403).json({
        error: 'Your account registration has been rejected. Please contact the portal administrator.',
        accountStatus: 'REJECTED'
      });
    }

    if (accountStatus === 'PENDING_VERIFICATION' || user.isEmailVerified === false || (supaLoginSuccess && !supaUserConfirmed)) {
      return res.status(403).json({
        error: 'Email verification pending. Please verify your email address before logging in.',
        isUnverified: true,
        accountStatus: 'PENDING_VERIFICATION',
        email: user.email
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        error: 'Account suspended or access restricted. Please contact the portal administrator.',
        accountStatus
      });
    }

    // Strict Role Verification: Profile role in database must match requested role
    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        error: `This account is registered as ${user.role}. Please select the ${user.role} tab above to sign in.`
      });
    }

    // Direct JWT session generation
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      departmentId: user.departmentId
    });

    return res.json({
      message: 'Login successful. Account active.',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        mobile: user.mobile,
        address: user.address,
        role: user.role,
        departmentId: user.departmentId,
        departmentName: user.departmentName,
        isActive: user.isActive,
        isEmailVerified: Boolean(user.isEmailVerified),
        accountStatus,
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    console.error('[Login Exception]:', err);
    return res.status(500).json({ error: 'Authentication failed. Please try again.' });
  }
});

// Get current logged-in profile
router.get('/me', authMiddleware, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    const user = await db.findProfileById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User profile not found' });

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        mobile: user.mobile,
        address: user.address,
        role: user.role,
        departmentId: user.departmentId,
        departmentName: user.departmentName,
        isActive: user.isActive,
        isEmailVerified: user.isEmailVerified ?? true,
        accountStatus: resolveAccountStatus(user),
        emailVerifiedAt: user.emailVerifiedAt,
        statusUpdatedAt: user.statusUpdatedAt,
        statusReason: user.statusReason,
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

// Check if system has an Admin account setup
router.get('/admin-exists', async (req, res) => {
  try {
    const admins = await db.getProfilesByRole('ADMIN');
    return res.json({ hasAdmin: admins.length > 0 });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to check admin status' });
  }
});

// Initial System Admin Creation (Only if no Admin exists yet)
router.post('/init-admin', async (req, res) => {
  try {
    const admins = await db.getProfilesByRole('ADMIN');
    if (admins.length > 0) {
      return res.status(400).json({ 
        error: 'System administrator already initialized. Please log in with existing Admin credentials.' 
      });
    }

    const { fullName, email, password, mobile } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full name, email and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    const admin = await db.createProfile({
      id,
      email: email.trim().toLowerCase(),
      passwordHash,
      fullName: fullName.trim(),
      mobile: mobile || '',
      role: 'ADMIN',
      isActive: true,
      isEmailVerified: true,
      createdAt: now
    });

    const token = generateToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
      fullName: admin.fullName
    });

    return res.status(201).json({
      message: 'System Administrator initialized successfully.',
      token,
      user: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        isActive: admin.isActive,
        isEmailVerified: true,
        createdAt: admin.createdAt
      }
    });
  } catch (err: any) {
    console.error('Admin init error:', err);
    return res.status(500).json({ error: 'Failed to initialize administrator' });
  }
});

/**
 * Password Reset - Send Reset Link via Supabase Auth
 * POST /api/auth/forgot-password
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Please enter your registered email address.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const appUrl = getAppUrl(req);
    const redirectTo = `${appUrl}/reset-password`;

    // Dispatch reset password email strictly using Supabase Auth
    if (supabaseAuth) {
      try {
        const { error: resetErr } = await supabaseAuth.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo
        });
        if (resetErr) {
          console.warn('[Supabase Auth resetPasswordForEmail notice]:', resetErr.message);
        }
      } catch (e: any) {
        console.warn('[Supabase Auth reset exception]:', e?.message || e);
      }
    }

    // Do NOT expose whether an email exists in a way that leaks account information.
    // Generic success message as mandated:
    return res.status(200).json({
      success: true,
      message: 'If an account exists for this email, a password reset link has been sent.'
    });

  } catch (err: any) {
    console.error('[Forgot Password Error]:', err);
    // Generic message to prevent account enumeration
    return res.status(200).json({
      success: true,
      message: 'If an account exists for this email, a password reset link has been sent.'
    });
  }
});

/**
 * Password Reset - Synchronize New Password after verified Supabase Auth recovery update
 * POST /api/auth/reset-password
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { email, newPassword, confirmPassword, code, token } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'New password is required.' });
    }

    if (newPassword.trim().length === 0 || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const tokenOrCode = (code || token || '').toString().trim();

    let isAuthorized = false;

    // 1. Verify active Supabase Auth recovery/user session token for this email
    if (bearerToken && supabaseAuth) {
      try {
        const { data: supaUserData, error: supaUserErr } = await supabaseAuth.auth.getUser(bearerToken);
        if (!supaUserErr && supaUserData?.user?.email?.toLowerCase().trim() === cleanEmail) {
          isAuthorized = true;
        }
      } catch {
        // Fall through to reset token check
      }
    }

    // 2. Or verify valid unexpired single-use password reset token/code if provided
    if (!isAuthorized && tokenOrCode) {
      const validTokenRecord = await db.findValidPasswordResetToken(cleanEmail, tokenOrCode);
      if (validTokenRecord) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(401).json({
        error: 'Invalid or expired password recovery session. Please request a new reset link.'
      });
    }

    // Compute new password hash and update user profile to preserve compatibility
    const newHash = hashPassword(newPassword);
    await db.updateProfilePassword(cleanEmail, newHash);

    if (tokenOrCode) {
      await db.markPasswordResetTokenUsed(tokenOrCode).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.'
    });

  } catch (err: any) {
    console.error('[Reset Password Error]:', err);
    return res.status(500).json({ error: 'Failed to reset password. Please try again.' });
  }
});

/**
 * Change Password for Authenticated User
 * POST /api/auth/change-password
 */
router.post('/change-password', authMiddleware, async (req: AuthenticatedRequest, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const user = await db.findProfileById(req.user!.id);
    if (!user) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    const isValid = verifyPassword(currentPassword, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const newHash = hashPassword(newPassword);
    await db.updateProfilePassword(user.id, newHash);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully!'
    });
  } catch (err: any) {
    console.error('[Change Password Error]:', err);
    return res.status(500).json({ error: 'Failed to change password.' });
  }
});

export default router;
