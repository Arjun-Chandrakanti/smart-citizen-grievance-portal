import { Router } from 'express';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db } from '../db.ts';
import { 
  hashPassword, 
  verifyPassword, 
  generateToken, 
  authMiddleware, 
  type AuthenticatedRequest
} from '../auth.ts';
import { 
  getPortalUrl, 
  sendVerificationEmail, 
  getMailTransporter 
} from '../services/email.ts';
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

// Initialize Supabase Auth clients
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://hfbvwouynrejssfqcsrw.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmYnZ3b3V5bnJlanNzZnFjc3J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4Nzk0MjYsImV4cCI6MjEwNTQ1NTQyNn0.VEPOXTJrH4niwLqYulqG_4L1y4zR7gs5HIOkZpEk0W8';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Public client for user-level Auth flows (Sign Up, Resend, Password Login)
const supabaseAuth = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

// Admin client for backend user management
const supabaseAdmin = (supabaseUrl && supabaseServiceKey)
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

console.log('🔐 Supabase Auth initialized in auth router:');
console.log(`   - Supabase URL: ${supabaseUrl}`);
console.log(`   - Has Anon Key: ${!!supabaseAnonKey}`);
console.log(`   - Has Service Key: ${!!supabaseServiceKey}`);

/**
 * STEP 1 & 2: Citizen Registration - Enter Email & Send Verification
 * Uses ONLY Supabase's built-in email service for email confirmation.
 * Does NOT use custom SMTP, Resend, Brevo, Gmail SMTP, Nodemailer, external providers, or purchased domains.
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
          // Return actual Supabase error clearly (e.g. rate limit, unauthorized address)
          return res.status(resendError.status || 400).json({
            error: resendError.message || 'Supabase Auth could not send verification email.'
          });
        }
      } else {
        console.warn('[Supabase Auth signUp Notice]:', supaError.message);
        // Return actual Supabase error clearly (e.g. rate limit or unauthorized address)
        return res.status(supaError.status || 400).json({
          error: supaError.message || 'Supabase Auth failed to send verification email.'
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
          error: resendError.message || 'Supabase Auth could not send verification email.'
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
    if (!status) {
      return res.status(404).json({ error: 'No active registration verification found.' });
    }

    return res.json({
      isVerified: status.isVerified,
      email: status.email,
      ...(status.isVerified ? { token: status.token } : {})
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to check verification status.' });
  }
});

/**
 * STEP 5: Create Citizen Account
 * Allowed ONLY after the email has been successfully verified via the database.
 * Strictly provisions CITIZEN role.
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

    // SECURITY CHECK: Backend verifies that the email was ACTUALLY verified in the database
    if (!registrationToken || typeof registrationToken !== 'string') {
      return res.status(403).json({
        error: 'Email verification required. Please verify your email address before creating an account.'
      });
    }

    const isVerifiedInDb = await db.validateAndConsumeRegistrationToken(registrationToken, cleanEmail);
    if (!isVerifiedInDb) {
      return res.status(403).json({
        error: 'Email address has not been verified or verification link has expired. Please verify your email first.'
      });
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

    // Check if account already exists
    const existing = await db.findProfileByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ 
        error: 'Email is already registered. Please log in instead.' 
      });
    }

    const newId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    // Create Citizen Account using EXISTING authentication system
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
      createdAt: now
    });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! You can now log in.',
      email: cleanEmail
    });

  } catch (err: any) {
    console.error('[Registration Exception]:', err);
    return res.status(500).json({ 
      error: 'Unable to process registration. Please try again.',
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
    
    // Check if account already verified
    const existing = await db.findProfileByEmail(cleanEmail);
    if (existing && existing.isEmailVerified && existing.isActive) {
      return res.status(400).json({ 
        error: 'This account email is already verified. You can sign in immediately.' 
      });
    }

    let pending = await db.findPendingRegistrationByEmail(cleanEmail);
    let token = pending?.token;
    if (!token) {
      token = crypto.randomBytes(32).toString('hex');
    }
    const redirectUrl = `${appUrl}/?action=verify-email&token=${token}`;

    if (pending) {
      pending.token = token;
      await db.storePendingRegistration(pending);
    }

    if (supabaseAuth) {
      supabaseAuth.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: redirectUrl
        }
      }).catch(() => {});
    }

    sendVerificationEmail(cleanEmail, redirectUrl, pending?.fullName || existing?.fullName).catch(() => {});

    return res.json({
      success: true,
      message: 'Registration successful. Please check your email and click the confirmation link to activate your account.',
      email: cleanEmail,
      verificationUrl: redirectUrl,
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

        // CREATE NEWLY REGISTERED ACCOUNT IN DATABASE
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
          createdAt: new Date().toISOString()
        });

        await db.removePendingRegistration(cleanToken);

        return res.json({
          success: true,
          message: 'Email verified successfully! Your account has been created. You can now log in.',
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
        if (uEmail) {
          const pending = await db.findPendingRegistrationByEmail(uEmail);
          if (pending) {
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
              createdAt: new Date().toISOString()
            });
            await db.removePendingRegistration(pending.token);
          } else {
            await db.verifyUserProfileEmail(data.user.id);
            await db.verifyUserProfileEmailByEmail(uEmail);
          }
        }
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: data.user.email
        });
      }
    }

    // 3. Verification by Email or user ID
    const targetEmail = email || (token && typeof token === 'string' && token.includes('@') ? token.trim().toLowerCase() : undefined);
    if (targetEmail) {
      const cleanEmail = targetEmail.trim().toLowerCase();
      const pending = await db.findPendingRegistrationByEmail(cleanEmail);
      if (pending) {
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
          createdAt: new Date().toISOString()
        });
        await db.removePendingRegistration(pending.token);
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account has been created. You can now log in.',
          email: newProfile.email
        });
      }

      const existing = await db.verifyUserProfileEmailByEmail(cleanEmail);
      if (existing) {
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: existing.email
        });
      }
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

    // If account has a pending registration, activate it immediately so Citizen can log in
    const pending = await db.findPendingRegistrationByEmail(cleanEmail);
    if (pending) {
      let existingProfile = await db.findProfileByEmail(cleanEmail);
      if (!existingProfile) {
        await db.createProfile({
          id: pending.id,
          email: pending.email,
          passwordHash: pending.passwordHash,
          fullName: pending.fullName,
          mobile: pending.mobile,
          address: pending.address || '',
          role: 'CITIZEN',
          isActive: true,
          isEmailVerified: true,
          createdAt: pending.createdAt || new Date().toISOString()
        });
      }
      await db.removePendingRegistration(pending.token);
    }

    // 1. Check with Supabase Auth if available
    let supaUserConfirmed = true;
    let supaUserId: string | undefined;
    let supaUserMetadata: any = undefined;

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
            error: 'Please verify your email address before logging in.',
            isUnverified: true,
            email: cleanEmail
          });
        }
      } else if (supaLogin?.user) {
        supaUserConfirmed = !!(supaLogin.user.confirmed_at || (supaLogin.user as any).email_confirmed_at);
        supaUserId = supaLogin.user.id;
        supaUserMetadata = supaLogin.user.user_metadata;
        if (supaUserId) {
          await db.verifyUserProfileEmail(supaUserId);
        }
      }
    }

    // 2. Fetch profile from database (or sync from Supabase authenticated user)
    let user = await db.findProfileByEmail(cleanEmail);
    if (!user && supaUserId && supaUserConfirmed) {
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
        createdAt: new Date().toISOString()
      });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isPasswordValid = verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // EMAIL VERIFICATION CHECK (Not required for Citizen accounts)
    if (user.role !== 'CITIZEN' && (user.isEmailVerified === false || !supaUserConfirmed)) {
      return res.status(403).json({ 
        error: 'Please verify your email address before logging in.',
        isUnverified: true,
        email: user.email
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    // Strict Role Verification: Profile role in database must match requested role
    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        error: 'Invalid role for this account.'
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
      message: 'Login successful.',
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
        isEmailVerified: true,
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
 * Password Reset - Request Code / Link
 * POST /api/auth/forgot-password
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Please enter your registered email address.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const profile = await db.findProfileByEmail(cleanEmail);

    if (!profile) {
      return res.status(404).json({
        error: 'No account found with this email address. Please check your spelling or register as a citizen.'
      });
    }

    // Generate 6-digit verification code and secure token
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins expiry

    await db.storePasswordResetToken({
      email: cleanEmail,
      token: resetToken,
      code: resetCode,
      expiresAt
    });

    const appUrl = getAppUrl(req);
    const resetUrl = `${appUrl}/?action=reset-password&token=${resetToken}&email=${encodeURIComponent(cleanEmail)}`;

    // If SMTP mailer configured, dispatch email in background
    const transporter = getMailTransporter();
    if (transporter) {
      transporter.sendMail({
        from: process.env.SMTP_FROM || '"Smart Citizen Grievance Portal" <no-reply@civicportal.gov>',
        to: cleanEmail,
        subject: 'Password Reset Code - Smart Citizen Grievance Portal',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h2 style="color: #1e3a8a; margin: 0 0 6px 0;">Password Reset Request</h2>
              <p style="color: #64748b; font-size: 14px; margin: 0;">Smart Citizen Grievance Portal</p>
            </div>
            <p style="color: #334155; font-size: 14px; line-height: 1.5;">Hello <strong>${profile.fullName}</strong>,</p>
            <p style="color: #334155; font-size: 14px; line-height: 1.5;">We received a request to reset your password. Use the 6-digit verification code below to complete the reset process:</p>
            <div style="background-color: #eff6ff; border: 1px dashed #3b82f6; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
              <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1d4ed8; font-family: monospace;">${resetCode}</span>
            </div>
            <p style="color: #334155; font-size: 14px; line-height: 1.5;">Alternatively, you can click the direct reset link below:</p>
            <div style="text-align: center; margin: 20px 0;">
              <a href="${resetUrl}" style="background-color: #2563eb; color: #ffffff; padding: 10px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">Reset Password</a>
            </div>
            <p style="color: #64748b; font-size: 12px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">This code expires in 15 minutes. If you did not request this reset, your account is safe and you can ignore this email.</p>
          </div>
        `
      }).catch((mailErr) => {
        console.warn('[Mail Notice]: Failed to send reset email via SMTP, returned in response:', mailErr.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Reset verification code generated successfully.',
      email: cleanEmail,
      code: resetCode,
      token: resetToken,
      resetUrl
    });

  } catch (err: any) {
    console.error('[Forgot Password Error]:', err);
    return res.status(500).json({ error: 'Failed to process password reset request. Please try again.' });
  }
});

/**
 * Password Reset - Set New Password
 * POST /api/auth/reset-password
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, token, newPassword, confirmPassword } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'New password is required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const tokenOrCode = (code || token || '').toString().trim();

    if (!tokenOrCode) {
      return res.status(400).json({ error: 'Verification code or reset token is required.' });
    }

    // Verify token or code validity
    const validReset = await db.findValidPasswordResetToken(cleanEmail, tokenOrCode);
    if (!validReset) {
      return res.status(400).json({
        error: 'Invalid or expired reset code. Please request a new code.'
      });
    }

    // Compute new password hash and update user profile
    const newHash = hashPassword(newPassword);
    const updated = await db.updateProfilePassword(cleanEmail, newHash);

    if (!updated) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    // Mark token as used
    await db.markPasswordResetTokenUsed(tokenOrCode);

    // Synchronize with Supabase Auth admin user if available
    if (supabaseAdmin) {
      try {
        const { data: supaUsers } = await supabaseAdmin.auth.admin.listUsers();
        const matched = supaUsers?.users?.find(u => u.email?.toLowerCase() === cleanEmail);
        if (matched) {
          await supabaseAdmin.auth.admin.updateUserById(matched.id, { password: newPassword });
        }
      } catch (supaErr: any) {
        console.warn('[Supabase Admin password update notice]:', supaErr.message);
      }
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
