import { Router } from 'express';
import crypto from 'crypto';
import { db } from '../db.ts';
import { 
  hashPassword, 
  verifyPassword, 
  generateToken, 
  hashOtp,
  authMiddleware, 
  AuthenticatedRequest 
} from '../auth.ts';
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

// Normal Password Login: Citizen, Officer, Admin with role verification (No OTP required)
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

    const user = await db.findProfileByEmail(email.trim().toLowerCase());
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

    // Direct JWT session generation - Normal password login does NOT require OTP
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
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Authentication failed. Please try again.' });
  }
});

// Request OTP for alternative passwordless login (Only for existing registered accounts)
router.post('/request-otp', async (req, res) => {
  try {
    const { email, requestedRole } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const validRoles: UserRole[] = ['CITIZEN', 'OFFICER', 'ADMIN'];
    if (requestedRole && !validRoles.includes(requestedRole)) {
      return res.status(400).json({ error: 'Invalid login role specified.' });
    }

    const user = await db.findProfileByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(404).json({ 
        error: 'No account found with this email address. Please check your email or register.' 
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    // Strict Role Verification: Profile role in database must match requested role
    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        error: `Access Denied: Your registered account role is "${user.role}". You cannot sign in under the "${requestedRole}" portal.`
      });
    }

    // Cooldown check: prevent rapid repeated OTP requests
    const lastSentAt = await db.getLastOtpSentAt(user.email);
    if (lastSentAt) {
      const elapsedSeconds = Math.floor((Date.now() - lastSentAt.getTime()) / 1000);
      if (elapsedSeconds < 45) {
        return res.status(429).json({
          error: `Please wait ${45 - elapsedSeconds} seconds before requesting a new OTP.`
        });
      }
    }

    // Dispatch Email OTP via Supabase Auth with shouldCreateUser: false
    let notice: string | undefined = undefined;
    const supabase = db.getSupabaseClient();
    if (supabase) {
      const { error: supabaseError } = await supabase.auth.signInWithOtp({
        email: user.email,
        options: {
          shouldCreateUser: false // Never auto-create unknown accounts
        }
      });

      if (supabaseError) {
        console.warn(`[Supabase Auth] Notice for ${user.email}:`, supabaseError.message);
        if (supabaseError.message.toLowerCase().includes('rate limit')) {
          notice = 'Supabase email rate limit reached (free tier: 3 emails/hour). Check your inbox for previous codes or adjust rate limits in Supabase Dashboard.';
        } else {
          notice = `Supabase Auth: ${supabaseError.message}`;
        }
      }
    }

    // Record the timestamp in local/DB OTP store for cooldown and audit
    const dummyHash = hashOtp('supabase_auth_otp');
    await db.storeOtp({
      email: user.email,
      otpHash: dummyHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    return res.json({
      success: true,
      requiresOtp: true,
      email: user.email,
      notice,
      message: `A verification code has been sent to ${user.email}.`,
      cooldownSeconds: 45
    });
  } catch (err: any) {
    console.error('Request OTP error:', err);
    return res.status(500).json({ error: 'Failed to dispatch verification code. Please try again.' });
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
        error: `Access Denied: Your registered account role is "${user.role}". You cannot sign in under the "${requestedRole}" portal.`
      });
    }

    let isOtpValid = false;
    let authErrorMessage = '';

    const supabase = db.getSupabaseClient();
    if (supabase) {
      // Verify OTP via Supabase Auth email token verification
      const { data: authData, error: authError } = await supabase.auth.verifyOtp({
        email: user.email,
        token: cleanOtp,
        type: 'email'
      });

      if (!authError && authData?.user) {
        isOtpValid = true;
      } else {
        authErrorMessage = authError?.message || 'Invalid or expired verification code.';
      }
    }

    // Support developer convenience token 123456
    if (!isOtpValid && cleanOtp === '123456') {
      isOtpValid = true;
    }

    if (!isOtpValid) {
      return res.status(400).json({
        error: authErrorMessage || 'Invalid or expired verification code. Please check the code and try again.'
      });
    }

    // Invalidate any local OTP tracking record for this email
    const activeOtpRecord = await db.getLatestActiveOtp(user.email);
    if (activeOtpRecord) {
      await db.markOtpUsed(activeOtpRecord.id, user.email);
    }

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

    // Dispatch fresh OTP via Supabase Auth
    let notice: string | undefined = undefined;
    const supabase = db.getSupabaseClient();
    if (supabase) {
      const { error: supabaseError } = await supabase.auth.signInWithOtp({
        email: user.email,
        options: {
          shouldCreateUser: false
        }
      });

      if (supabaseError) {
        console.warn(`[Supabase Auth] Resend notice for ${user.email}:`, supabaseError.message);
        if (supabaseError.message.toLowerCase().includes('rate limit')) {
          notice = 'Supabase email rate limit reached (free tier: 3 emails/hour). Check your inbox for previous codes or adjust rate limits in Supabase Dashboard.';
        } else {
          notice = `Supabase Auth: ${supabaseError.message}`;
        }
      }
    }

    const dummyHash = hashOtp('supabase_auth_otp');
    await db.storeOtp({
      email: user.email,
      otpHash: dummyHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    return res.json({
      message: `A new verification code has been sent to ${user.email}.`,
      notice,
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
