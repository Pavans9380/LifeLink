import { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
  preferredLanguage: string;
  emailVerified: boolean;
  phoneVerified: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

async function resolveUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  // 1. Try local JWT session token first
  try {
    const payload = verifySessionToken(token);
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);
    if (rows[0] && rows[0].isActive) {
      const u = rows[0];
      return {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        preferredLanguage: u.preferredLanguage,
        emailVerified: u.emailVerified,
        phoneVerified: u.phoneVerified,
      };
    }
  } catch {
    // Fall through to Firebase ID Token check
  }

  // 2. Try Firebase ID Token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@lifelink.local`;
    const fullName = decoded.name || email.split('@')[0];

    const upserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        fullName,
        role: 'patient',
        emailVerified: Boolean(decoded.email_verified),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    const u = upserted[0];
    if (!u || !u.isActive) return null;

    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      preferredLanguage: u.preferredLanguage,
      emailVerified: u.emailVerified,
      phoneVerified: u.phoneVerified,
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = await resolveUserFromToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Session expired or invalid token.' });
  }
  req.authUser = user;
  next();
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const user = await resolveUserFromToken(token);
    if (user) {
      req.authUser = user;
    }
  }
  next();
};

export const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Access restricted. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
};
