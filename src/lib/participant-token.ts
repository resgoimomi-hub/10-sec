import crypto from 'node:crypto';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_FALLBACK_SECRET;
}

export interface ParticipantTokenPayload {
  participantId: number;
  participantCode: string;
  fullName: string;
  iat: number;
}

export function signParticipantToken(payload: Omit<ParticipantTokenPayload, 'iat'>): string {
  const fullPayload: ParticipantTokenPayload = {
    ...payload,
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyParticipantToken(token: string): ParticipantTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ParticipantTokenPayload;
    if (
      typeof parsed.participantId !== 'number' ||
      typeof parsed.participantCode !== 'string' ||
      typeof parsed.fullName !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
