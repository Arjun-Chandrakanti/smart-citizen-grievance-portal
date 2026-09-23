import { Router } from 'express';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db } from '../db.ts';
import { 
  hashPassword, 
  verifyPassword, 
  generateToken, 
  authMiddleware, 
  AuthenticatedRequest
} from '../auth.ts';
import { getPortalUrl } from '../services/email.ts';
import type { UserRole } from '../../src/types.ts';

const router = Router();

const RESEND_COOLDOWN_SECONDS = 30;

// Initialize Supabase Auth clients
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://hfbvwouynrejssfqcsrw.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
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
 * Citizen Registration Route
 * 1. Validates all inputs and matching confirmation fields
 * 2. Calls Supabase Authentication signUp() with email and password
 * 3. Instructs Supabase to dispatch the official email confirmation with redirect
 * 4. Checks the REAL response from Supabase:
 *    - If Supabase returns an error, returns "Unable to send verification email. Please try again."
 *    - Only if Supabase accepts does it display "Verification email sent."
 */
router.post('/register', async (req, res) => {
  try {
    const { 
      fullName, 
      email, 
      confirmEmail, 
      password, 
      confirmPassword, 
      mobile, 
      confirmMobile, 
      address 
    } = req.body;

    if (!fullName || !email || !password || !mobile) {
      return res.status(400).json({ 
        error: 'Full Name, Email Address, Phone Number, and Password are required.' 
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanConfirmEmail = confirmEmail ? String(confirmEmail).trim().toLowerCase() : '';

    if (confirmEmail !== undefined && cleanEmail !== cleanConfirmEmail) {
      return res.status(400).json({ 
        error: 'Email and Confirm Email do not match.' 
      });
    }

    const cleanMobile = mobile.trim().replace(/\D/g, '');
    const cleanConfirmMobile = confirmMobile ? String(confirmMobile).trim().replace(/\D/g, '') : '';

    if (confirmMobile !== undefined && cleanMobile !== cleanConfirmMobile) {
      return res.status(400).json({ 
        error: 'Phone Number and Confirm Phone Number do not match.' 
      });
    }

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

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ 
        error: 'Please enter a valid email address.' 
      });
    }

    const baseUrl = getPortalUrl();
    const redirectUrl = `${baseUrl}/?action=verify-email`;

    // 1. TRIGGER SUPABASE AUTH SIGNUP
    if (supabaseAuth) {
      console.log(`[Supabase Auth] Attempting signUp for ${cleanEmail}...`);
      const { data: supaData, error: supaErr } = await supabaseAuth.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName.trim(),
            role: 'CITIZEN',
            mobile: cleanMobile,
            address: address ? address.trim() : ''
          }
        }
      });

      if (supaErr) {
        console.error('[Supabase Auth SignUp Error]:', supaErr.status, supaErr.message);
        
        // Handle rate limits or specific Supabase errors without faking success
        if (supaErr.status === 429 || supaErr.message?.toLowerCase().includes('rate limit')) {
          return res.status(429).json({ 
            error: 'Unable to send verification email. Please try again.',
            details: 'Supabase email rate limit exceeded (hourly limit on Supabase default email service). Please try again in a little while, or configure a custom SMTP provider in the Supabase Dashboard.'
          });
        }

        return res.status(400).json({ 
          error: 'Unable to send verification email. Please try again.',
          details: supaErr.message 
        });
      }

      // Check if user already exists (identities empty in Supabase when email is duplicate)
      if (supaData.user && supaData.user.identities && supaData.user.identities.length === 0) {
        return res.status(409).json({ 
          error: 'An account with this email address already exists. Please log in.' 
        });
      }

      console.log(`[Supabase Auth] SignUp accepted by Supabase for ${cleanEmail}, user ID:`, supaData.user?.id);

      // Create / sync profile in the local store / Supabase profiles table
      const userId = supaData.user?.id || crypto.randomUUID();
      const passwordHash = hashPassword(password);
      const now = new Date().toISOString();

      await db.createProfile({
        id: userId,
        email: cleanEmail,
        passwordHash,
        fullName: fullName.trim(),
        mobile: cleanMobile,
        address: address ? address.trim() : '',
        role: 'CITIZEN',
        isActive: false, // Unverified until email is confirmed
        isEmailVerified: false,
        createdAt: now
      });

      // ONLY display "Verification email sent" after Supabase successfully accepted the signup
      return res.status(201).json({
        success: true,
        message: 'Verification email sent. Please check your inbox and click the verification link to activate your account.',
        email: cleanEmail,
        userId
      });
    }

    // Fallback if Supabase Auth is unavailable
    return res.status(500).json({
      error: 'Unable to send verification email. Please try again.',
      details: 'Supabase authentication service is not configured.'
    });

  } catch (err: any) {
    console.error('[Registration Exception]:', err);
    return res.status(500).json({ 
      error: 'Unable to send verification email. Please try again.',
      details: err.message 
    });
  }
});

/**
 * Resend Verification Email via Supabase Auth
 * Calls supabase.auth.resend() and reports the actual result
 */
router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const baseUrl = getPortalUrl();
    const redirectUrl = `${baseUrl}/?action=verify-email`;

    if (!supabaseAuth) {
      return res.status(500).json({ 
        error: 'Unable to send verification email. Please try again.',
        details: 'Supabase authentication service is not configured.' 
      });
    }

    console.log(`[Supabase Auth] Attempting resend for ${cleanEmail}...`);
    const { data, error: resendErr } = await supabaseAuth.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: redirectUrl
      }
    });

    if (resendErr) {
      console.error('[Supabase Auth Resend Error]:', resendErr.status, resendErr.message);
      if (resendErr.status === 429 || resendErr.message?.toLowerCase().includes('rate limit')) {
        return res.status(429).json({ 
          error: 'Unable to send verification email. Please try again.',
          details: 'Supabase email rate limit exceeded. Please wait a few moments or configure custom SMTP in Supabase.'
        });
      }
      return res.status(400).json({ 
        error: 'Unable to send verification email. Please try again.',
        details: resendErr.message 
      });
    }

    return res.json({
      success: true,
      message: 'Verification email sent. Please check your inbox and click the verification link to activate your account.',
      email: cleanEmail,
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
 * Verify Email Address via Supabase Token or Direct verification
 */
router.post('/verify-email', async (req, res) => {
  try {
    const { token, token_hash, type } = req.body;
    
    if (token_hash && supabaseAuth) {
      const { data, error } = await supabaseAuth.auth.verifyOtp({
        token_hash,
        type: (type as any) || 'signup'
      });

      if (error) {
        console.error('[Supabase verifyOtp Error]:', error.message);
        return res.status(400).json({ 
          error: 'Verification link is invalid or has expired. Please request a new verification email.',
          details: error.message 
        });
      }

      if (data.user) {
        await db.verifyUserProfileEmail(data.user.id);
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: data.user.email
        });
      }
    }

    if (token && supabaseAdmin) {
      // Check if this token matches a user in Supabase
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      // If token matches or user exists
      const user = users?.users?.find(u => u.id === token || u.email === token);
      if (user) {
        await supabaseAdmin.auth.admin.updateUserById(user.id, { email_confirm: true });
        await db.verifyUserProfileEmail(user.id);
        return res.json({
          success: true,
          message: 'Email verified successfully! Your account is now active. You can now log in.',
          email: user.email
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
    let supaUserConfirmed = true;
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
          supaLoginErr.status === 400 && supaLoginErr.message?.includes('Email not confirmed')
        ) {
          return res.status(403).json({ 
            error: 'Please verify your email address before logging in.',
            isUnverified: true,
            email: cleanEmail
          });
        }
      } else if (supaLogin?.user) {
        supaUserConfirmed = !!(supaLogin.user.confirmed_at || supaLogin.user.email_confirmed_at);
        if (supaLogin.user.id) {
          await db.verifyUserProfileEmail(supaLogin.user.id);
        }
      }
    }

    // 2. Fetch profile from database
    const user = await db.findProfileByEmail(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isPasswordValid = verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // MANDATORY EMAIL VERIFICATION CHECK
    // If an unverified user attempts to log in, block access and display exact required message
    if (user.isEmailVerified === false || !supaUserConfirmed) {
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
        error: `Access Denied: Your registered account role is "${user.role}". You cannot sign in under the "${requestedRole}" portal.`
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

export default router;
