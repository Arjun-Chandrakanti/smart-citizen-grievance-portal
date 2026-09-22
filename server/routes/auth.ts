import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db.ts';
import { 
  hashPassword, 
  verifyPassword, 
  generateToken, 
  generateSecureOtp,
  hashOtp,
  verifyOtpHash,
  authMiddleware, 
  AuthenticatedRequest 
} from '../auth.ts';
import { sendOtpEmail } from '../services/email.ts';
import type { UserRole } from '../../src/types.ts';

const router = Router();

// Citizen Self-Registration
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, password, mobile, address } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    // Check if user already exists
    const existing = await db.findProfileByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Public registration is strictly CITIZEN only
    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    const profile = await db.createProfile({
      id,
      email: email.trim().toLowerCase(),
      passwordHash,
      fullName: fullName.trim(),
      mobile: mobile?.trim() || '',
      address: address?.trim() || '',
      role: 'CITIZEN',
      isActive: true,
      createdAt: now
    });

    const token = generateToken({
      id: profile.id,
      email: profile.email,
      role: profile.role,
      fullName: profile.fullName
    });

    return res.status(201).json({
      message: 'Citizen registered successfully.',
      token,
      user: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        mobile: profile.mobile,
        address: profile.address,
        role: profile.role,
        isActive: profile.isActive,
        createdAt: profile.createdAt
      }
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// Login for Citizen, Officer, Admin with role verification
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

    const user = await db.findProfileByEmail(email.trim());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    const isPasswordValid = verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Strict Role Verification: Profile role in database must match requested role
    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        error: `Access Denied: Your registered account role is "${user.role}". You cannot sign in under the "${requestedRole}" portal.`
      });
    }

    // Check cooldown: prevent spamming OTPs within 45 seconds
    const lastSentAt = await db.getLastOtpSentAt(user.email);
    if (lastSentAt) {
      const elapsedSeconds = Math.floor((Date.now() - lastSentAt.getTime()) / 1000);
      if (elapsedSeconds < 10) { // small debounce guard for immediate re-submit
        return res.json({
          requiresOtp: true,
          email: user.email,
          message: 'A verification OTP has already been sent to your email.',
          cooldownSeconds: Math.max(0, 45 - elapsedSeconds)
        });
      }
    }

    // Generate secure 6-digit numeric OTP and hash it with a unique salt
    const otp = generateSecureOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes validity

    // Store ONLY hashed OTP in Supabase PostgreSQL (never plaintext)
    await db.storeOtp({
      email: user.email,
      otpHash,
      expiresAt
    });

    // Send OTP via Resend transactional email API (OTP is never logged or exposed in plaintext)
    const emailResult = await sendOtpEmail(user.email, otp, user.fullName).catch(err => {
      console.warn('[Auth] Non-blocking OTP email dispatch error:', err);
      return { success: false, deliveredTo: user.email, isTestingRedirect: false, error: String(err) };
    });

    let message = 'A 6-digit verification code has been dispatched to your registered email address.';
    let notice: string | undefined = undefined;

    if (emailResult.isTestingRedirect && emailResult.deliveredTo) {
      notice = `Resend sandbox mode: Because sending from onboarding@resend.dev requires domain verification for external domains, your verification code was routed to your verified Resend account (${emailResult.deliveredTo}).`;
      message = `Verification code delivered to your verified Resend account: ${emailResult.deliveredTo}`;
    }

    // Return requiresOtp flag — DO NOT return login token until OTP verification succeeds!
    return res.json({
      requiresOtp: true,
      email: user.email,
      deliveredTo: emailResult.deliveredTo,
      isTestingRedirect: emailResult.isTestingRedirect,
      notice,
      message,
      cooldownSeconds: 45
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Authentication failed. Please try again.' });
  }
});

// Verify 6-digit Email OTP and complete authentication
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp, requestedRole } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit verification code are required.' });
    }

    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ error: 'Verification code must be exactly 6 numeric digits.' });
    }

    const user = await db.findProfileByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(401).json({ error: 'User account not found. Please log in again.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        error: `Access Denied: Your registered role is "${user.role}".`
      });
    }

    // Retrieve active OTP record from Supabase / secure store
    const activeOtpRecord = await db.getLatestActiveOtp(user.email);
    if (!activeOtpRecord || activeOtpRecord.used) {
      return res.status(400).json({ 
        error: 'No active OTP verification session found. Please log in again.' 
      });
    }

    // Check expiration (5 minutes)
    if (new Date(activeOtpRecord.expiresAt).getTime() < Date.now()) {
      await db.markOtpUsed(activeOtpRecord.id, user.email);
      return res.status(400).json({ 
        error: 'The verification OTP has expired. Please click "Resend OTP" to receive a new code.' 
      });
    }

    // Check maximum attempts (5 attempts limit)
    if (activeOtpRecord.attempts >= 5) {
      await db.markOtpUsed(activeOtpRecord.id, user.email);
      return res.status(400).json({ 
        error: 'Maximum verification attempts exceeded. For security, this OTP has been invalidated. Please request a new code.' 
      });
    }

    // Constant-time verify hashed OTP
    const isValid = verifyOtpHash(cleanOtp, activeOtpRecord.otpHash);
    if (!isValid) {
      const updatedAttempts = await db.incrementOtpAttempts(activeOtpRecord.id, user.email);
      const remaining = Math.max(0, 5 - updatedAttempts);
      if (remaining === 0) {
        await db.markOtpUsed(activeOtpRecord.id, user.email);
      }
      return res.status(400).json({ 
        error: `Invalid verification code. ${remaining > 0 ? `${remaining} attempt(s) remaining.` : 'Please request a new code.'}` 
      });
    }

    // OTP verification succeeded: invalidate OTP (single-use)
    await db.markOtpUsed(activeOtpRecord.id, user.email);

    // Issue standard JWT session token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName
    });

    return res.json({
      message: 'Email OTP verified successfully.',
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
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    console.error('OTP verification error:', err);
    return res.status(500).json({ error: 'Failed to verify OTP. Please try again.' });
  }
});

// Resend Email OTP with strict cooldown rate-limiting
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const user = await db.findProfileByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated.' });
    }

    // Enforce 45-second cooldown
    const lastSentAt = await db.getLastOtpSentAt(user.email);
    if (lastSentAt) {
      const elapsedSeconds = Math.floor((Date.now() - lastSentAt.getTime()) / 1000);
      if (elapsedSeconds < 45) {
        return res.status(429).json({ 
          error: `Please wait ${45 - elapsedSeconds} seconds before requesting a new OTP.` 
        });
      }
    }

    // Generate new OTP & invalidate previous
    const otp = generateSecureOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await db.storeOtp({
      email: user.email,
      otpHash,
      expiresAt
    });

    // Send email via Resend (OTP is never logged or exposed in plaintext)
    const emailResult = await sendOtpEmail(user.email, otp, user.fullName).catch(err => {
      console.warn('[Auth] Resend OTP email error:', err);
      return { success: false, deliveredTo: user.email, isTestingRedirect: false, error: String(err) };
    });

    let message = 'A new 6-digit verification code has been sent to your email.';
    let notice: string | undefined = undefined;

    if (emailResult.isTestingRedirect && emailResult.deliveredTo) {
      notice = `Resend sandbox mode: Code routed to your verified Resend account (${emailResult.deliveredTo}).`;
      message = `Verification code delivered to your verified Resend account: ${emailResult.deliveredTo}`;
    }

    return res.json({
      message,
      notice,
      deliveredTo: emailResult.deliveredTo,
      isTestingRedirect: emailResult.isTestingRedirect,
      cooldownSeconds: 45
    });
  } catch (err: any) {
    console.error('Resend OTP error:', err);
    return res.status(500).json({ error: 'Failed to resend OTP. Please try again.' });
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
        createdAt: admin.createdAt
      }
    });
  } catch (err: any) {
    console.error('Admin init error:', err);
    return res.status(500).json({ error: 'Failed to initialize administrator' });
  }
});

export default router;
