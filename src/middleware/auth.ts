import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyParticipantToken, type ParticipantTokenPayload } from '../lib/participant-token.ts';
import { getAdminCount, isUserAdmin } from '../db/queries.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export interface ParticipantRequest extends Request {
  participant?: ParticipantTokenPayload;
}

export function getEnvAdminEmails(): string[] {
  const raw = process.env['ADMIN_EMAILS'] || '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const email = (req.user.email || '').toLowerCase();
  const envAdmins = getEnvAdminEmails();

  if (email && envAdmins.includes(email)) {
    next();
    return;
  }

  try {
    const authorized = await isUserAdmin(req.user.uid, email);
    if (authorized) {
      next();
      return;
    }

    const adminCount = await getAdminCount();
    const canClaim = adminCount === 0 && envAdmins.length === 0;
    res.status(403).json({
      error: 'Forbidden: Administrator access is required.',
      canClaim,
    });
    return;
  } catch (error) {
    console.error('Admin verification failed:', error);
    res.status(500).json({ error: 'Failed to verify administrator privileges.' });
    return;
  }
};

export const requireParticipant = (
  req: ParticipantRequest,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Registration required before playing.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyParticipantToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired participant session. Please register again.' });
    return;
  }

  req.participant = payload;
  next();
};
