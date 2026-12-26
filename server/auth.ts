import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../src/types.ts';
import { db, resolveAccountStatus } from './db.ts';

/**
 * Resolve JWT signing secret strictly from environment configuration in production.
 * In development/test, if JWT_SECRET is unset, generate an ephemeral cryptographically
 * random key in memory (never a hardcoded literal secret).
 */
function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Missing or weak JWT_SECRET environment variable. Configure a strong JWT_SECRET (min 16 characters) before starting in production.'
    );
  }

  if (configured && configured.length < 16) {
    console.warn(
      '⚠️ [Auth Config] JWT_SECRET is shorter than 16 characters. Using an ephemeral runtime secret in development; configure a strong JWT_SECRET in your environment.'
    );
  } else {
    console.warn(
      '⚠️ [Auth Config] JWT_SECRET is not set. Using an ephemeral in-memory secret for this development session (existing tokens will expire on restart).'
    );
  }

  return crypto.randomBytes(32).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();

// Non-loginable sentinel stored when an account is exclusively managed by Supabase Auth
export const SUPABASE_AUTH_MANAGED_SENTINEL = '__SUPABASE_AUTH_MANAGED__';

export interface TokenPayload {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  departmentId?: string;
  exp: number;
}

/**
 * Hash a password using scrypt with a random 16-byte salt.
 * Format: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time hex buffer comparison to prevent timing side-channels.
 */
function safeHexEqual(aHex: string, bHex: string): boolean {
  try {
    const a = Buffer.from(aHex, 'hex');
    const b = Buffer.from(bHex, 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Constant-time UTF-8 string comparison for base64url HMAC signatures.
 */
function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verify a plaintext password against a stored hash.
 * Supports:
 *  - Modern scrypt format: scrypt$<salt>$<hash>
 *  - Legacy PBKDF2-SHA512 format: <salt>:<hash> (backward compatibility for existing users)
 * Rejects Supabase-managed sentinel values and has NO hardcoded bypass passwords.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || storedHash === SUPABASE_AUTH_MANAGED_SENTINEL) {
    return false;
  }

  // Modern scrypt hash format
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, originalHash] = parts;
    if (!salt || !originalHash) return false;
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return safeHexEqual(derived, originalHash);
  }

  // Legacy PBKDF2-SHA512 format (existing database records)
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return safeHexEqual(hash, originalHash);
}

export function generateToken(payload: Omit<TokenPayload, 'exp'>): string {
  const exp = Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60); // 7 days
  const tokenData: TokenPayload = { ...payload, exp };
  const encodedPayload = Buffer.from(JSON.stringify(tokenData)).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;
    const expectedSignature = crypto.createHmac('sha256', JWT_SECRET).update(encodedPayload).digest('base64url');
    if (!safeStringEqual(signature, expectedSignature)) return null;

    const payloadStr = Buffer.from(encodedPayload, 'base64url').toString('utf-8');
    const payload = JSON.parse(payloadStr) as TokenPayload;
    if (!payload?.id || !payload?.role || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // expired
    }
    return payload;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = authHeader.split(' ')[1];
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }

  try {
    const liveProfile = await db.findProfileById(payload.id);
    if (!liveProfile) {
      return res.status(401).json({ error: 'Account not found or session is no longer valid. Please log in again.' });
    }

    const status = resolveAccountStatus(liveProfile);

    if (status === 'SUSPENDED') {
      return res.status(403).json({
        error: 'Your account has been suspended or access is restricted. Please contact the portal administrator.',
        accountStatus: 'SUSPENDED'
      });
    }

    if (status === 'REJECTED') {
      return res.status(403).json({
        error: 'Your account registration has been rejected. Please contact the portal administrator.',
        accountStatus: 'REJECTED'
      });
    }

    if (status === 'PENDING_VERIFICATION' || liveProfile.isEmailVerified === false) {
      return res.status(403).json({
        error: 'Email verification pending. Please verify your email address before accessing protected features.',
        isUnverified: true,
        accountStatus: 'PENDING_VERIFICATION'
      });
    }

    if (!liveProfile.isActive) {
      return res.status(403).json({
        error: 'Your account is currently inactive. Please contact the portal administrator.',
        accountStatus: status
      });
    }

    // Use live role & departmentId from database (prevents stale JWT privilege drift)
    req.user = {
      ...payload,
      role: liveProfile.role,
      fullName: liveProfile.fullName,
      departmentId: liveProfile.departmentId
    };
    return next();
  } catch (err) {
    console.error('[Auth Middleware Error]:', err);
    return res.status(500).json({ error: 'Failed to verify account status.' });
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Authorized for ${allowedRoles.join(', ')} only.`
      });
    }
    next();
  };
}
