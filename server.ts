import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as dotenv from 'dotenv';
import {
  addAdminByEmail,
  AdminClaimLockedError,
  claimInitialAdmin,
  createTourEnquiry,
  DuplicateMobileError,
  getAdminCount,
  getAdminDashboardData,
  getAllAttemptsForExport,
  getChallengeSettings,
  getFilteredExportData,
  getParticipantAttempts,
  getParticipantById,
  getPublicLeaderboard,
  getTourPackages,
  listAdmins,
  ParticipantNotFoundError,
  recordGameAttempt,
  registerParticipant,
  resumeParticipant,
  updateChallengeSettings,
  updateTourPackage,
} from './src/db/queries.ts';
import { buildChallengeExcelWorkbook } from './src/lib/excel-report.ts';
import {
  getEnvAdminEmails,
  requireAdmin,
  requireAuth,
  requireParticipant,
  type AuthRequest,
  type ParticipantRequest,
} from './src/middleware/auth.ts';
import { signParticipantToken } from './src/lib/participant-token.ts';
import {
  formatSecondsDecimal,
  formatStopwatch,
  isValidIndianMobile,
  normalizeIndianMobile,
} from './src/lib/timing.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Protect CSV formulas in Excel
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

// Public challenge configuration (never exposes PII or secrets)
app.get('/api/config', async (_req, res) => {
  try {
    const settings = await getChallengeSettings();
    res.json({
      preventDuplicateRegistration: settings.preventDuplicateRegistration,
      instagramProfileUrl: settings.instagramProfileUrl,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load configuration';
    res.status(500).json({ error: message });
  }
});

function isSafeImageOrLinkUrl(value: string, allowEmpty = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Public Tour Packages (Domestic & International)
app.get('/api/tours', async (_req, res) => {
  try {
    const packages = await getTourPackages();
    res.json({ packages });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load tours';
    res.status(500).json({ error: message });
  }
});

// Public Tour Package Enquiry Submission
app.post('/api/tours/enquire', async (req, res) => {
  try {
    const packageId = Number(req.body?.packageId);
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const rawMobile = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 60) : '';
    const rawTravelers = Number(req.body?.travelers ?? 2);
    const preferredMonth =
      typeof req.body?.preferredMonth === 'string' ? req.body.preferredMonth.trim().slice(0, 40) : '';
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 500) : '';

    if (!Number.isInteger(packageId) || packageId <= 0) {
      res.status(400).json({ error: 'Invalid destination package selected.' });
      return;
    }

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2 to 80 characters).' });
      return;
    }

    const mobileNumber = normalizeIndianMobile(rawMobile);
    if (!isValidIndianMobile(mobileNumber)) {
      res.status(400).json({
        error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      });
      return;
    }

    const travelers =
      Number.isInteger(rawTravelers) && rawTravelers >= 1 && rawTravelers <= 50 ? rawTravelers : 2;

    const enquiry = await createTourEnquiry({
      packageId,
      fullName,
      mobileNumber,
      city,
      travelers,
      preferredMonth,
      notes,
    });

    if (!enquiry) {
      res.status(404).json({ error: 'Selected destination package was not found.' });
      return;
    }

    res.status(201).json({ enquiry });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Could not submit enquiry';
    res.status(500).json({ error: message });
  }
});

// Participant Registration
app.post('/api/participants/register', async (req, res) => {
  try {
    const rawName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const rawMobile = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';
    const rawCity = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
    const instagramFollowConfirmed = req.body?.instagramFollowConfirmed === true;
    const consentAccepted = req.body?.consentAccepted === true;

    if (rawName.length < 2 || rawName.length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2 to 80 characters).' });
      return;
    }

    const mobileNumber = normalizeIndianMobile(rawMobile);
    if (!isValidIndianMobile(mobileNumber)) {
      res.status(400).json({
        error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      });
      return;
    }

    if (rawCity.length < 2 || rawCity.length > 60 || rawCity.toLowerCase() === 'other') {
      res.status(400).json({
        error: 'Please select your city in Tamil Nadu (or enter your city name if you chose Other).',
      });
      return;
    }

    if (!instagramFollowConfirmed) {
      res.status(400).json({
        error: 'Please follow Goimomi Holidays on Instagram and confirm the checkbox to proceed.',
      });
      return;
    }

    if (!consentAccepted) {
      res.status(400).json({
        error: 'Please accept the privacy consent to register and participate.',
      });
      return;
    }

    const participant = await registerParticipant(
      rawName,
      mobileNumber,
      rawCity,
      instagramFollowConfirmed,
      consentAccepted,
    );
    const participantToken = signParticipantToken({
      participantId: participant.id,
      participantCode: participant.participantCode,
      fullName: participant.fullName,
    });

    res.status(201).json({
      participant: {
        id: participant.id,
        participantCode: participant.participantCode,
        fullName: participant.fullName,
        city: participant.city,
        createdAt: participant.createdAt,
      },
      participantToken,
    });
  } catch (error: unknown) {
    if (error instanceof DuplicateMobileError) {
      res.status(409).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Registration failed';
    res.status(500).json({ error: message });
  }
});

// Returning Participant Resume (requires exact mobile + unique participant ID)
app.post('/api/participants/resume', async (req, res) => {
  try {
    const rawMobile = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';
    const rawCode =
      typeof req.body?.participantCode === 'string' ? req.body.participantCode.trim().toUpperCase() : '';

    const mobileNumber = normalizeIndianMobile(rawMobile);
    if (!isValidIndianMobile(mobileNumber)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }

    if (!/^GH-[A-Z0-9]{6}$/.test(rawCode)) {
      res.status(400).json({ error: 'Please enter your valid Participant ID (e.g. GH-XXXXXX).' });
      return;
    }

    const participant = await resumeParticipant(mobileNumber, rawCode);
    const participantToken = signParticipantToken({
      participantId: participant.id,
      participantCode: participant.participantCode,
      fullName: participant.fullName,
    });

    res.json({
      participant: {
        id: participant.id,
        participantCode: participant.participantCode,
        fullName: participant.fullName,
        city: participant.city,
        createdAt: participant.createdAt,
      },
      participantToken,
    });
  } catch (error: unknown) {
    if (error instanceof ParticipantNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Could not resume session';
    res.status(500).json({ error: message });
  }
});

// Record an immutable game attempt immediately upon STOP
app.post('/api/attempts', requireParticipant, async (req: ParticipantRequest, res) => {
  try {
    const participantPayload = req.participant!;
    const rawElapsedMs = req.body?.elapsedMs;
    const wasBackgrounded = req.body?.wasBackgrounded === true;

    if (
      typeof rawElapsedMs !== 'number' ||
      !Number.isFinite(rawElapsedMs) ||
      rawElapsedMs < 0 ||
      rawElapsedMs > 3600000
    ) {
      res.status(400).json({ error: 'Invalid elapsed timing measurement.' });
      return;
    }

    const existingParticipant = await getParticipantById(participantPayload.participantId);
    if (!existingParticipant) {
      res.status(401).json({ error: 'Participant registration not found.' });
      return;
    }

    const attempt = await recordGameAttempt(
      existingParticipant.id,
      rawElapsedMs,
      wasBackgrounded,
    );

    res.status(201).json({
      attempt: {
        id: attempt.id,
        attemptCode: attempt.attemptCode,
        actualElapsedMs: attempt.actualElapsedMs,
        displayedTime: attempt.displayedTime,
        differenceMs: attempt.differenceMs,
        status: attempt.status,
        wasBackgrounded: attempt.wasBackgrounded,
        createdAt: attempt.createdAt,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save attempt';
    res.status(500).json({ error: message });
  }
});

// Fetch current participant's own attempt history
app.get('/api/attempts/mine', requireParticipant, async (req: ParticipantRequest, res) => {
  try {
    const attempts = await getParticipantAttempts(req.participant!.participantId);
    res.json({ attempts });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch attempts';
    res.status(500).json({ error: message });
  }
});

// Public top-precision leaderboard (zero PII)
app.get('/api/leaderboard', async (_req, res) => {
  try {
    const entries = await getPublicLeaderboard(15);
    res.json({ entries });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load leaderboard';
    res.status(500).json({ error: message });
  }
});

// Admin Auth status & one-time bootstrap claim
app.get('/api/admin/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = (req.user!.email || '').toLowerCase();
    const envAdmins = getEnvAdminEmails();
    const adminCount = await getAdminCount();

    if (email && envAdmins.includes(email)) {
      res.json({ isAdmin: true, canClaim: false, email });
      return;
    }

    const { isUserAdmin } = await import('./src/db/queries.ts');
    const authorized = await isUserAdmin(req.user!.uid, email);
    res.json({
      isAdmin: authorized,
      canClaim: !authorized && adminCount === 0 && envAdmins.length === 0,
      email,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to check admin status';
    res.status(500).json({ error: message });
  }
});

app.post('/api/admin/claim', requireAuth, async (req: AuthRequest, res) => {
  try {
    const envAdmins = getEnvAdminEmails();
    if (envAdmins.length > 0) {
      res.status(403).json({
        error: 'Admin access is managed via environment configuration.',
      });
      return;
    }

    const email = req.user!.email || '';
    if (!email) {
      res.status(400).json({ error: 'Authenticated Google account does not have an email address.' });
      return;
    }

    const claimed = await claimInitialAdmin(req.user!.uid, email, req.user!.name);
    res.status(201).json({ admin: claimed });
  } catch (error: unknown) {
    if (error instanceof AdminClaimLockedError) {
      res.status(403).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Failed to claim admin access';
    res.status(500).json({ error: message });
  }
});

// Protected Admin Dashboard Data
app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const search = typeof req.query['q'] === 'string' ? req.query['q'] : '';
    const city = typeof req.query['city'] === 'string' ? req.query['city'] : 'ALL';
    const rawIg = typeof req.query['ig'] === 'string' ? req.query['ig'] : 'ALL';
    const igStatus =
      rawIg === 'CONFIRMED' || rawIg === 'NOT_CONFIRMED' ? rawIg : 'ALL';

    const [data, adminList] = await Promise.all([
      getAdminDashboardData({ searchQuery: search, city, igStatus }),
      listAdmins(),
    ]);
    res.json({
      ...data,
      admins: adminList,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load dashboard';
    res.status(500).json({ error: message });
  }
});

// Protected Admin Settings Update
app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const preventDuplicate = req.body?.preventDuplicateRegistration;
    const rawInstagramUrl = req.body?.instagramProfileUrl;

    if (preventDuplicate !== undefined && typeof preventDuplicate !== 'boolean') {
      res.status(400).json({ error: 'preventDuplicateRegistration must be a boolean.' });
      return;
    }

    let validInstagramUrl: string | undefined;
    if (rawInstagramUrl !== undefined) {
      if (typeof rawInstagramUrl !== 'string') {
        res.status(400).json({ error: 'Invalid Instagram profile URL.' });
        return;
      }
      const trimmedUrl = rawInstagramUrl.trim();
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          res.status(400).json({ error: 'Instagram URL must start with https://' });
          return;
        }
        validInstagramUrl = parsed.toString();
      } catch {
        res.status(400).json({ error: 'Please enter a valid Instagram profile URL (https://...).' });
        return;
      }
    }

    const updated = await updateChallengeSettings({
      preventDuplicateRegistration: preventDuplicate,
      instagramProfileUrl: validInstagramUrl,
    });
    res.json({ settings: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update settings';
    res.status(500).json({ error: message });
  }
});

// Protected Admin Update Tour Package
app.patch('/api/admin/tours/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const packageId = Number(req.params['id']);
    if (!Number.isInteger(packageId) || packageId <= 0) {
      res.status(400).json({ error: 'Invalid package ID.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const startingPrice = Number(req.body?.startingPrice);
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 280) : '';
    const packageUrl = typeof req.body?.packageUrl === 'string' ? req.body.packageUrl.trim() : '';

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Destination name must be between 2 and 60 characters.' });
      return;
    }

    if (!Number.isInteger(startingPrice) || startingPrice < 1 || startingPrice > 10000000) {
      res.status(400).json({ error: 'Starting price must be a positive whole number in rupees.' });
      return;
    }

    if (!isSafeImageOrLinkUrl(imageUrl, false) || imageUrl.length > 500) {
      res.status(400).json({
        error: 'Image URL must be a valid https:// link or /assets/... path.',
      });
      return;
    }

    if (!isSafeImageOrLinkUrl(packageUrl, true) || packageUrl.length > 500) {
      res.status(400).json({
        error: 'Optional package link must be a valid https:// link or / path.',
      });
      return;
    }

    const updated = await updateTourPackage(packageId, {
      name,
      startingPrice,
      imageUrl,
      summary,
      packageUrl,
    });

    if (!updated) {
      res.status(404).json({ error: 'Destination package not found.' });
      return;
    }

    res.json({ package: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update package';
    res.status(500).json({ error: message });
  }
});

// Protected Admin Add Co-Admin by Email
app.post('/api/admin/admins', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const added = await addAdminByEmail(email);
    const adminsList = await listAdmins();
    res.status(201).json({ added, admins: adminsList });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to add administrator';
    res.status(500).json({ error: message });
  }
});

// Protected Admin CSV Export (Participants Summary or Detailed Attempts)
app.get('/api/admin/export', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const mode = req.query['type'] === 'attempts' ? 'attempts' : 'participants';
    const utf8Bom = '\uFEFF';

    if (mode === 'attempts') {
      const rows = await getAllAttemptsForExport();
      const header = [
        'Attempt ID',
        'Participant ID',
        'Full Name',
        'Mobile Number',
        'City',
        'Instagram Follow Confirmed',
        'Instagram Confirmed At',
        'Registered At',
        'Stopping Time (SS.MS)',
        'Actual Elapsed (ms)',
        'Difference From 10.000s (s)',
        'Difference (ms)',
        'Status',
        'Tab Switched',
        'Attempt Date & Time',
      ].join(',');

      const lines = rows.map((r) =>
        [
          escapeCsvCell(r.attemptCode),
          escapeCsvCell(r.participantCode),
          escapeCsvCell(r.fullName),
          escapeCsvCell(r.mobileNumber),
          escapeCsvCell(r.city),
          escapeCsvCell(r.instagramFollowConfirmed ? 'Yes' : 'No'),
          escapeCsvCell(
            r.instagramFollowConfirmedAt
              ? new Date(r.instagramFollowConfirmedAt).toISOString()
              : '',
          ),
          escapeCsvCell(new Date(r.registeredAt).toISOString()),
          escapeCsvCell(formatStopwatch(r.actualElapsedMs)),
          escapeCsvCell(r.actualElapsedMs),
          escapeCsvCell(formatSecondsDecimal(r.differenceMs)),
          escapeCsvCell(r.differenceMs),
          escapeCsvCell(r.status),
          escapeCsvCell(r.wasBackgrounded ? 'Yes' : 'No'),
          escapeCsvCell(new Date(r.attemptedAt).toISOString()),
        ].join(','),
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="goimomi-10s-challenge-attempts.csv"',
      );
      res.send(utf8Bom + [header, ...lines].join('\r\n'));
      return;
    }

    const search = typeof req.query['q'] === 'string' ? req.query['q'] : '';
    const city = typeof req.query['city'] === 'string' ? req.query['city'] : 'ALL';
    const rawIg = typeof req.query['ig'] === 'string' ? req.query['ig'] : 'ALL';
    const igStatus =
      rawIg === 'CONFIRMED' || rawIg === 'NOT_CONFIRMED' ? rawIg : 'ALL';

    const data = await getAdminDashboardData({ searchQuery: search, city, igStatus });
    const header = [
      'Participant ID',
      'Full Name',
      'Mobile Number',
      'City',
      'Instagram Follow Confirmed',
      'Instagram Confirmed At',
      'Consent Accepted',
      'Registration Date & Time',
      'Total Attempts',
      'Best Stopping Time (SS.MS)',
      'Best Elapsed (ms)',
      'Best Difference (s)',
      'Best Status',
    ].join(',');

    const lines = data.participants.map((p) =>
      [
        escapeCsvCell(p.participantCode),
        escapeCsvCell(p.fullName),
        escapeCsvCell(p.mobileNumber),
        escapeCsvCell(p.city),
        escapeCsvCell(p.instagramFollowConfirmed ? 'Yes' : 'No'),
        escapeCsvCell(
          p.instagramFollowConfirmedAt
            ? new Date(p.instagramFollowConfirmedAt).toISOString()
            : '',
        ),
        escapeCsvCell(p.consentAccepted ? 'Yes' : 'No'),
        escapeCsvCell(new Date(p.createdAt).toISOString()),
        escapeCsvCell(p.attemptCount),
        escapeCsvCell(p.bestAttempt ? formatStopwatch(p.bestAttempt.actualElapsedMs) : 'No attempts'),
        escapeCsvCell(p.bestAttempt?.actualElapsedMs ?? ''),
        escapeCsvCell(
          p.bestAttempt ? formatSecondsDecimal(p.bestAttempt.differenceMs) : '',
        ),
        escapeCsvCell(p.bestAttempt?.status ?? ''),
      ].join(','),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="goimomi-10s-challenge-participants.csv"',
    );
    res.send(utf8Bom + [header, ...lines].join('\r\n'));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Export failed';
    res.status(500).json({ error: message });
  }
});

// Protected Admin Excel (.xlsx) Multi-Sheet Export (Participant Details, Game Attempts, Summary Report)
app.get('/api/admin/export-excel', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const scope = req.query['scope'] === 'ALL' ? 'ALL' : 'FILTERED';
    const searchQuery = typeof req.query['q'] === 'string' ? req.query['q'] : '';
    const city = typeof req.query['city'] === 'string' ? req.query['city'] : 'ALL';
    const rawIg = typeof req.query['ig'] === 'string' ? req.query['ig'] : 'ALL';
    const igStatus =
      rawIg === 'CONFIRMED' || rawIg === 'NOT_CONFIRMED' ? rawIg : 'ALL';
    const rawDateFrom =
      typeof req.query['dateFrom'] === 'string' ? req.query['dateFrom'].trim() : '';
    const rawDateTo =
      typeof req.query['dateTo'] === 'string' ? req.query['dateTo'].trim() : '';
    const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(rawDateFrom) ? rawDateFrom : '';
    const dateTo = /^\d{4}-\d{2}-\d{2}$/.test(rawDateTo) ? rawDateTo : '';

    const rawAttemptStatus =
      typeof req.query['attemptStatus'] === 'string' ? req.query['attemptStatus'] : 'ALL';
    const attemptStatus =
      rawAttemptStatus === 'EXACT' ||
      rawAttemptStatus === 'EARLY_LATE' ||
      rawAttemptStatus === 'EARLY' ||
      rawAttemptStatus === 'LATE'
        ? rawAttemptStatus
        : 'ALL';

    const reportData = await getFilteredExportData({
      scope,
      searchQuery,
      city,
      igStatus,
      dateFrom,
      dateTo,
      attemptStatus,
    });

    const buffer = await buildChallengeExcelWorkbook(reportData);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="GOIMOMI_10_SECOND_CHALLENGE_REPORT.xlsx"',
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Excel export failed';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Goimomi Holidays server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
