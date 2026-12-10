import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from './index.ts';
import {
  admins,
  challengeSettings,
  gameAttempts,
  participants,
  tourEnquiries,
  tourPackages,
} from './schema.ts';
import { calculateAttemptResult, type AttemptStatus } from '../lib/timing.ts';

export class DuplicateMobileError extends Error {
  constructor(message = 'This mobile number is already registered for the challenge.') {
    super(message);
    this.name = 'DuplicateMobileError';
  }
}

export class ParticipantNotFoundError extends Error {
  constructor(message = 'No participant found matching that mobile number and participant ID.') {
    super(message);
    this.name = 'ParticipantNotFoundError';
  }
}

export class AdminClaimLockedError extends Error {
  constructor(message = 'Administrator access has already been claimed.') {
    super(message);
    this.name = 'AdminClaimLockedError';
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode(prefix: string, length = 6): string {
  const bytes = crypto.randomBytes(length);
  let body = '';
  for (let i = 0; i < length; i++) {
    body += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return `${prefix}-${body}`;
}

export async function getChallengeSettings() {
  try {
    await db
      .insert(challengeSettings)
      .values({
        id: 1,
        preventDuplicateRegistration: true,
        instagramProfileUrl: 'https://www.instagram.com/goimomiholidays/',
      })
      .onConflictDoNothing({ target: challengeSettings.id });

    const rows = await db
      .select()
      .from(challengeSettings)
      .where(eq(challengeSettings.id, 1))
      .limit(1);

    return (
      rows[0] ?? {
        id: 1,
        preventDuplicateRegistration: true,
        instagramProfileUrl: 'https://www.instagram.com/goimomiholidays/',
        updatedAt: new Date(),
      }
    );
  } catch (error) {
    console.error('Database query failed (getChallengeSettings):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateChallengeSettings(patch: {
  preventDuplicateRegistration?: boolean;
  instagramProfileUrl?: string;
}) {
  try {
    const existing = await getChallengeSettings();
    const nextPreventDuplicate =
      typeof patch.preventDuplicateRegistration === 'boolean'
        ? patch.preventDuplicateRegistration
        : existing.preventDuplicateRegistration;
    const nextInstagramUrl =
      typeof patch.instagramProfileUrl === 'string' && patch.instagramProfileUrl.trim()
        ? patch.instagramProfileUrl.trim()
        : existing.instagramProfileUrl;

    const result = await db
      .insert(challengeSettings)
      .values({
        id: 1,
        preventDuplicateRegistration: nextPreventDuplicate,
        instagramProfileUrl: nextInstagramUrl,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: challengeSettings.id,
        set: {
          preventDuplicateRegistration: nextPreventDuplicate,
          instagramProfileUrl: nextInstagramUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0]!;
  } catch (error) {
    console.error('Database update failed (updateChallengeSettings):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function registerParticipant(
  fullName: string,
  mobileNumber: string,
  city: string,
  instagramFollowConfirmed: boolean,
  consentAccepted: boolean,
) {
  try {
    const settings = await getChallengeSettings();

    if (settings.preventDuplicateRegistration) {
      const existing = await db
        .select({ id: participants.id })
        .from(participants)
        .where(eq(participants.mobileNumber, mobileNumber))
        .limit(1);

      if (existing.length > 0) {
        throw new DuplicateMobileError(
          'This mobile number is already registered for the Goimomi Holidays 10 Second Challenge.',
        );
      }
    }

    const participantCode = generateCode('GH', 6);
    const now = new Date();
    const inserted = await db
      .insert(participants)
      .values({
        participantCode,
        fullName,
        mobileNumber,
        city,
        instagramFollowConfirmed,
        instagramFollowConfirmedAt: instagramFollowConfirmed ? now : null,
        consentAccepted,
        consentTimestamp: now,
      })
      .returning();

    return inserted[0]!;
  } catch (error) {
    if (error instanceof DuplicateMobileError) {
      throw error;
    }
    console.error('Database insert failed (registerParticipant):', error);
    throw new Error('Registration could not be completed. Please try again later.', {
      cause: error,
    });
  }
}

export async function resumeParticipant(mobileNumber: string, participantCode: string) {
  try {
    const rows = await db
      .select()
      .from(participants)
      .where(
        sql`${participants.mobileNumber} = ${mobileNumber} AND UPPER(${participants.participantCode}) = ${participantCode.toUpperCase()}`,
      )
      .limit(1);

    if (rows.length === 0) {
      throw new ParticipantNotFoundError();
    }
    return rows[0]!;
  } catch (error) {
    if (error instanceof ParticipantNotFoundError) {
      throw error;
    }
    console.error('Database query failed (resumeParticipant):', error);
    throw new Error('Could not verify participant details. Please try again.', { cause: error });
  }
}

export async function getParticipantById(participantId: number) {
  try {
    const rows = await db
      .select({
        id: participants.id,
        participantCode: participants.participantCode,
        fullName: participants.fullName,
        createdAt: participants.createdAt,
      })
      .from(participants)
      .where(eq(participants.id, participantId))
      .limit(1);

    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed (getParticipantById):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordGameAttempt(
  participantId: number,
  rawElapsedMs: number,
  wasBackgrounded: boolean,
) {
  try {
    const calculated = calculateAttemptResult(rawElapsedMs);
    const attemptCode = generateCode('ATT', 6);

    const inserted = await db
      .insert(gameAttempts)
      .values({
        attemptCode,
        participantId,
        actualElapsedMs: calculated.actualElapsedMs,
        displayedTime: calculated.displayedTime,
        differenceMs: calculated.differenceMs,
        status: calculated.status,
        wasBackgrounded,
      })
      .returning();

    return inserted[0]!;
  } catch (error) {
    console.error('Database insert failed (recordGameAttempt):', error);
    throw new Error('Failed to save game attempt. Please try again.', { cause: error });
  }
}

export async function getParticipantAttempts(participantId: number) {
  try {
    return await db
      .select({
        id: gameAttempts.id,
        attemptCode: gameAttempts.attemptCode,
        actualElapsedMs: gameAttempts.actualElapsedMs,
        displayedTime: gameAttempts.displayedTime,
        differenceMs: gameAttempts.differenceMs,
        status: gameAttempts.status,
        createdAt: gameAttempts.createdAt,
      })
      .from(gameAttempts)
      .where(eq(gameAttempts.participantId, participantId))
      .orderBy(desc(gameAttempts.createdAt))
      .limit(50);
  } catch (error) {
    console.error('Database query failed (getParticipantAttempts):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getPublicLeaderboard(limitCount = 15) {
  try {
    // Public leaderboard never exposes mobile numbers or PII
    const rows = await db
      .select({
        attemptCode: gameAttempts.attemptCode,
        participantCode: participants.participantCode,
        fullName: participants.fullName,
        actualElapsedMs: gameAttempts.actualElapsedMs,
        displayedTime: gameAttempts.displayedTime,
        differenceMs: gameAttempts.differenceMs,
        status: gameAttempts.status,
        createdAt: gameAttempts.createdAt,
      })
      .from(gameAttempts)
      .innerJoin(participants, eq(gameAttempts.participantId, participants.id))
      .orderBy(asc(gameAttempts.differenceMs), asc(gameAttempts.createdAt))
      .limit(limitCount);

    return rows;
  } catch (error) {
    console.error('Database query failed (getPublicLeaderboard):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getAdminCount(): Promise<number> {
  try {
    const rows = await db.select({ count: sql<number>`COUNT(*)::int` }).from(admins);
    return rows[0]?.count ?? 0;
  } catch (error) {
    console.error('Database query failed (getAdminCount):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function isUserAdmin(uid: string, email: string): Promise<boolean> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const rows = await db
      .select({ id: admins.id, uid: admins.uid })
      .from(admins)
      .where(
        normalizedEmail
          ? or(eq(admins.uid, uid), sql`LOWER(${admins.email}) = ${normalizedEmail}`)
          : eq(admins.uid, uid),
      )
      .limit(1);

    if (rows.length > 0) {
      // Bind UID if admin was pre-added by email
      if (rows[0]!.uid !== uid && rows[0]!.uid.startsWith('pending:')) {
        await db.update(admins).set({ uid }).where(eq(admins.id, rows[0]!.id));
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Database query failed (isUserAdmin):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function claimInitialAdmin(uid: string, email: string, displayName?: string) {
  try {
    return await db.transaction(async (tx) => {
      const existingCount = await tx.select({ count: sql<number>`COUNT(*)::int` }).from(admins);
      if ((existingCount[0]?.count ?? 0) > 0) {
        throw new AdminClaimLockedError();
      }
      const inserted = await tx
        .insert(admins)
        .values({
          uid,
          email: email.trim().toLowerCase(),
          displayName: displayName || null,
        })
        .returning();
      return inserted[0]!;
    });
  } catch (error) {
    if (error instanceof AdminClaimLockedError) {
      throw error;
    }
    console.error('Database transaction failed (claimInitialAdmin):', error);
    throw new Error('Failed to claim admin access. Please try again.', { cause: error });
  }
}

export async function listAdmins() {
  try {
    return await db
      .select({
        id: admins.id,
        email: admins.email,
        displayName: admins.displayName,
        createdAt: admins.createdAt,
      })
      .from(admins)
      .orderBy(asc(admins.createdAt));
  } catch (error) {
    console.error('Database query failed (listAdmins):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function addAdminByEmail(email: string) {
  try {
    const normalized = email.trim().toLowerCase();
    const inserted = await db
      .insert(admins)
      .values({
        uid: `pending:${normalized}`,
        email: normalized,
      })
      .onConflictDoNothing({ target: admins.email })
      .returning();
    return inserted[0] ?? null;
  } catch (error) {
    console.error('Database insert failed (addAdminByEmail):', error);
    throw new Error('Failed to add admin email. Please try again.', { cause: error });
  }
}

export interface AdminParticipantRow {
  id: number;
  participantCode: string;
  fullName: string;
  mobileNumber: string;
  city: string;
  instagramFollowConfirmed: boolean;
  instagramFollowConfirmedAt: Date | null;
  consentAccepted: boolean;
  createdAt: Date;
  attemptCount: number;
  bestAttempt: {
    attemptCode: string;
    actualElapsedMs: number;
    displayedTime: string;
    differenceMs: number;
    status: AttemptStatus;
    createdAt: Date;
  } | null;
  attempts: Array<{
    id: number;
    attemptCode: string;
    actualElapsedMs: number;
    displayedTime: string;
    differenceMs: number;
    status: AttemptStatus;
    wasBackgrounded: boolean;
    createdAt: Date;
  }>;
}

export interface AdminDashboardFilters {
  searchQuery?: string;
  city?: string;
  igStatus?: 'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED';
}

export async function getAdminDashboardData(filters: AdminDashboardFilters = {}) {
  try {
    const [participantCountRow, attemptStatsRow, cityStatsRows, settings, packagesList, enquiriesList] =
      await Promise.all([
        db.select({ count: sql<number>`COUNT(*)::int` }).from(participants),
        db
          .select({
            totalAttempts: sql<number>`COUNT(*)::int`,
            exactAttempts: sql<number>`COUNT(*) FILTER (WHERE ${gameAttempts.status} = 'EXACT')::int`,
            earlyStops: sql<number>`COUNT(*) FILTER (WHERE ${gameAttempts.status} = 'EARLY')::int`,
            lateStops: sql<number>`COUNT(*) FILTER (WHERE ${gameAttempts.status} = 'LATE')::int`,
          })
          .from(gameAttempts),
        db
          .select({
            city: participants.city,
            count: sql<number>`COUNT(*)::int`,
          })
          .from(participants)
          .groupBy(participants.city)
          .orderBy(desc(sql`COUNT(*)`), asc(participants.city)),
        getChallengeSettings(),
        getTourPackages(),
        listTourEnquiries(50),
      ]);

    const conditions: SQL[] = [];
    const trimmed = (filters.searchQuery || '').trim();
    if (trimmed) {
      const searchCond = or(
        ilike(participants.fullName, `%${trimmed}%`),
        ilike(participants.mobileNumber, `%${trimmed}%`),
        ilike(participants.participantCode, `%${trimmed}%`),
      );
      if (searchCond) conditions.push(searchCond);
    }

    const cityFilter = (filters.city || '').trim();
    if (cityFilter && cityFilter !== 'ALL') {
      conditions.push(eq(participants.city, cityFilter));
    }

    if (filters.igStatus === 'CONFIRMED') {
      conditions.push(eq(participants.instagramFollowConfirmed, true));
    } else if (filters.igStatus === 'NOT_CONFIRMED') {
      conditions.push(eq(participants.instagramFollowConfirmed, false));
    }

    const participantRows =
      conditions.length > 0
        ? await db
            .select()
            .from(participants)
            .where(and(...conditions))
            .orderBy(desc(participants.createdAt))
        : await db.select().from(participants).orderBy(desc(participants.createdAt));

    const allAttempts = await db
      .select()
      .from(gameAttempts)
      .orderBy(desc(gameAttempts.createdAt));

    const attemptsByParticipant = new Map<number, AdminParticipantRow['attempts']>();
    for (const attempt of allAttempts) {
      const list = attemptsByParticipant.get(attempt.participantId) ?? [];
      list.push({
        id: attempt.id,
        attemptCode: attempt.attemptCode,
        actualElapsedMs: attempt.actualElapsedMs,
        displayedTime: attempt.displayedTime,
        differenceMs: attempt.differenceMs,
        status: attempt.status as AttemptStatus,
        wasBackgrounded: attempt.wasBackgrounded,
        createdAt: attempt.createdAt,
      });
      attemptsByParticipant.set(attempt.participantId, list);
    }

    const enrichedParticipants: AdminParticipantRow[] = participantRows.map((p) => {
      const pAttempts = attemptsByParticipant.get(p.id) ?? [];
      let best: AdminParticipantRow['bestAttempt'] = null;
      for (const att of pAttempts) {
        if (!best || att.differenceMs < best.differenceMs) {
          best = {
            attemptCode: att.attemptCode,
            actualElapsedMs: att.actualElapsedMs,
            displayedTime: att.displayedTime,
            differenceMs: att.differenceMs,
            status: att.status,
            createdAt: att.createdAt,
          };
        }
      }
      return {
        id: p.id,
        participantCode: p.participantCode,
        fullName: p.fullName,
        mobileNumber: p.mobileNumber,
        city: p.city,
        instagramFollowConfirmed: p.instagramFollowConfirmed,
        instagramFollowConfirmedAt: p.instagramFollowConfirmedAt,
        consentAccepted: p.consentAccepted,
        createdAt: p.createdAt,
        attemptCount: pAttempts.length,
        bestAttempt: best,
        attempts: pAttempts,
      };
    });

    const stats = {
      totalParticipants: participantCountRow[0]?.count ?? 0,
      totalAttempts: attemptStatsRow[0]?.totalAttempts ?? 0,
      exactAttempts: attemptStatsRow[0]?.exactAttempts ?? 0,
      earlyStops: attemptStatsRow[0]?.earlyStops ?? 0,
      lateStops: attemptStatsRow[0]?.lateStops ?? 0,
    };

    const availableCities = cityStatsRows.map((row) => row.city);

    return {
      stats,
      cityStats: cityStatsRows,
      availableCities,
      settings: {
        preventDuplicateRegistration: settings.preventDuplicateRegistration,
        instagramProfileUrl: settings.instagramProfileUrl,
      },
      participants: enrichedParticipants,
      tourPackages: packagesList,
      tourEnquiries: enquiriesList,
    };
  } catch (error) {
    console.error('Database query failed (getAdminDashboardData):', error);
    throw new Error('Failed to load dashboard data. Please try again.', { cause: error });
  }
}

export async function getAllAttemptsForExport() {
  try {
    return await db
      .select({
        attemptCode: gameAttempts.attemptCode,
        participantCode: participants.participantCode,
        fullName: participants.fullName,
        mobileNumber: participants.mobileNumber,
        city: participants.city,
        instagramFollowConfirmed: participants.instagramFollowConfirmed,
        instagramFollowConfirmedAt: participants.instagramFollowConfirmedAt,
        registeredAt: participants.createdAt,
        actualElapsedMs: gameAttempts.actualElapsedMs,
        displayedTime: gameAttempts.displayedTime,
        differenceMs: gameAttempts.differenceMs,
        status: gameAttempts.status,
        wasBackgrounded: gameAttempts.wasBackgrounded,
        attemptedAt: gameAttempts.createdAt,
      })
      .from(gameAttempts)
      .innerJoin(participants, eq(gameAttempts.participantId, participants.id))
      .orderBy(desc(gameAttempts.createdAt));
  } catch (error) {
    console.error('Database query failed (getAllAttemptsForExport):', error);
    throw new Error('Failed to export attempts data.', { cause: error });
  }
}

export interface ExcelExportFilters {
  scope: 'ALL' | 'FILTERED';
  searchQuery?: string;
  city?: string;
  igStatus?: 'ALL' | 'CONFIRMED' | 'NOT_CONFIRMED';
  dateFrom?: string;
  dateTo?: string;
  attemptStatus?: 'ALL' | 'EXACT' | 'EARLY_LATE' | 'EARLY' | 'LATE';
}

export async function getFilteredExportData(filters: ExcelExportFilters) {
  try {
    const isAllScope = filters.scope === 'ALL';
    const participantConditions: SQL[] = [];

    if (!isAllScope) {
      const trimmed = (filters.searchQuery || '').trim();
      if (trimmed) {
        const searchCond = or(
          ilike(participants.fullName, `%${trimmed}%`),
          ilike(participants.mobileNumber, `%${trimmed}%`),
          ilike(participants.participantCode, `%${trimmed}%`),
        );
        if (searchCond) participantConditions.push(searchCond);
      }

      const cityFilter = (filters.city || '').trim();
      if (cityFilter && cityFilter !== 'ALL') {
        participantConditions.push(eq(participants.city, cityFilter));
      }

      if (filters.igStatus === 'CONFIRMED') {
        participantConditions.push(eq(participants.instagramFollowConfirmed, true));
      } else if (filters.igStatus === 'NOT_CONFIRMED') {
        participantConditions.push(eq(participants.instagramFollowConfirmed, false));
      }
    }

    const baseParticipants =
      participantConditions.length > 0
        ? await db
            .select()
            .from(participants)
            .where(and(...participantConditions))
            .orderBy(desc(participants.createdAt))
        : await db.select().from(participants).orderBy(desc(participants.createdAt));

    const startBoundary =
      !isAllScope && filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)
        ? new Date(`${filters.dateFrom}T00:00:00.000+05:30`)
        : null;
    const endBoundary =
      !isAllScope && filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)
        ? new Date(`${filters.dateTo}T23:59:59.999+05:30`)
        : null;

    const participantIds = baseParticipants.map((p) => p.id);
    const rawAttempts =
      participantIds.length > 0
        ? await db
            .select()
            .from(gameAttempts)
            .where(inArray(gameAttempts.participantId, participantIds))
            .orderBy(desc(gameAttempts.createdAt))
        : [];

    const matchesDateRange = (d: Date) => {
      const ts = new Date(d).getTime();
      if (startBoundary && ts < startBoundary.getTime()) return false;
      if (endBoundary && ts > endBoundary.getTime()) return false;
      return true;
    };

    const matchesAttemptStatus = (status: string) => {
      if (isAllScope || !filters.attemptStatus || filters.attemptStatus === 'ALL') return true;
      if (filters.attemptStatus === 'EXACT') return status === 'EXACT';
      if (filters.attemptStatus === 'EARLY_LATE') return status === 'EARLY' || status === 'LATE';
      return status === filters.attemptStatus;
    };

    const filteredAttemptsRaw = rawAttempts.filter(
      (att) => matchesDateRange(att.createdAt) && matchesAttemptStatus(att.status),
    );

    const attemptsByParticipant = new Map<number, typeof filteredAttemptsRaw>();
    for (const att of filteredAttemptsRaw) {
      const list = attemptsByParticipant.get(att.participantId) ?? [];
      list.push(att);
      attemptsByParticipant.set(att.participantId, list);
    }

    const requireMatchingAttempts =
      !isAllScope && Boolean(filters.attemptStatus && filters.attemptStatus !== 'ALL');

    const finalParticipantsRaw = baseParticipants.filter((p) => {
      const pMatchingAttempts = attemptsByParticipant.get(p.id) ?? [];
      if (requireMatchingAttempts && pMatchingAttempts.length === 0) {
        return false;
      }
      if (!isAllScope && (startBoundary || endBoundary)) {
        return matchesDateRange(p.createdAt) || pMatchingAttempts.length > 0;
      }
      return true;
    });

    const participantById = new Map(finalParticipantsRaw.map((p) => [p.id, p]));

    const exportParticipants = finalParticipantsRaw.map((p) => {
      const pAttempts = attemptsByParticipant.get(p.id) ?? [];
      let best: {
        attemptCode: string;
        actualElapsedMs: number;
        differenceMs: number;
        status: AttemptStatus;
        createdAt: Date;
      } | null = null;
      for (const att of pAttempts) {
        if (!best || att.differenceMs < best.differenceMs) {
          best = {
            attemptCode: att.attemptCode,
            actualElapsedMs: att.actualElapsedMs,
            differenceMs: att.differenceMs,
            status: att.status as AttemptStatus,
            createdAt: att.createdAt,
          };
        }
      }
      return {
        id: p.id,
        participantCode: p.participantCode,
        fullName: p.fullName,
        mobileNumber: p.mobileNumber,
        city: p.city,
        instagramFollowConfirmed: p.instagramFollowConfirmed,
        instagramFollowConfirmedAt: p.instagramFollowConfirmedAt,
        consentAccepted: p.consentAccepted,
        createdAt: p.createdAt,
        attemptCount: pAttempts.length,
        bestAttempt: best,
      };
    });

    const exportAttempts = filteredAttemptsRaw
      .filter((att) => participantById.has(att.participantId))
      .map((att) => {
        const owner = participantById.get(att.participantId)!;
        return {
          attemptCode: att.attemptCode,
          participantCode: owner.participantCode,
          participantName: owner.fullName,
          mobileNumber: owner.mobileNumber,
          actualElapsedMs: att.actualElapsedMs,
          differenceMs: att.differenceMs,
          status: att.status as AttemptStatus,
          createdAt: att.createdAt,
        };
      });

    const cityCountMap = new Map<string, number>();
    for (const p of exportParticipants) {
      cityCountMap.set(p.city, (cityCountMap.get(p.city) ?? 0) + 1);
    }
    const cityStats = [...cityCountMap.entries()]
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));

    let exactAttempts = 0;
    let earlyAttempts = 0;
    let lateAttempts = 0;
    for (const att of exportAttempts) {
      if (att.status === 'EXACT') exactAttempts++;
      else if (att.status === 'EARLY') earlyAttempts++;
      else if (att.status === 'LATE') lateAttempts++;
    }

    return {
      participants: exportParticipants,
      attempts: exportAttempts,
      summary: {
        totalParticipants: exportParticipants.length,
        totalAttempts: exportAttempts.length,
        exactAttempts,
        earlyAttempts,
        lateAttempts,
      },
      cityStats,
    };
  } catch (error) {
    console.error('Database query failed (getFilteredExportData):', error);
    throw new Error('Failed to build Excel export report.', { cause: error });
  }
}

const DEFAULT_TOUR_PACKAGES = [
  {
    slug: 'kerala',
    category: 'DOMESTIC',
    sortOrder: 1,
    name: 'Kerala',
    startingPrice: 5999,
    imageUrl: '/assets/tours/kerala.jpg',
    summary:
      'Alleppey backwater houseboats, lush Munnar tea estates, and tranquil coastal escapes.',
    packageUrl: '',
  },
  {
    slug: 'andaman',
    category: 'DOMESTIC',
    sortOrder: 2,
    name: 'Andaman',
    startingPrice: 12999,
    imageUrl: '/assets/tours/andaman.jpg',
    summary:
      'Turquoise Havelock lagoons, Radhanagar white-sand beaches, and Cellular Jail island heritage.',
    packageUrl: '',
  },
  {
    slug: 'manali',
    category: 'DOMESTIC',
    sortOrder: 3,
    name: 'Manali',
    startingPrice: 8999,
    imageUrl: '/assets/tours/manali.jpg',
    summary:
      'Solang Valley snow peaks, pine forest riverside stays, and scenic Atal Tunnel mountain passes.',
    packageUrl: '',
  },
  {
    slug: 'thailand',
    category: 'INTERNATIONAL',
    sortOrder: 1,
    name: 'Thailand',
    startingPrice: 19999,
    imageUrl: '/assets/tours/thailand.jpg',
    summary:
      'Krabi and Phi Phi limestone bays, turquoise island hopping, and vibrant Bangkok cultural experiences.',
    packageUrl: '',
  },
  {
    slug: 'dubai',
    category: 'INTERNATIONAL',
    sortOrder: 2,
    name: 'Dubai',
    startingPrice: 24999,
    imageUrl: '/assets/tours/dubai.jpg',
    summary:
      'Dubai Marina twilight cruises, Burj Khalifa skyline vistas, desert safari adventures, and luxury stays.',
    packageUrl: '',
  },
  {
    slug: 'singapore',
    category: 'INTERNATIONAL',
    sortOrder: 3,
    name: 'Singapore',
    startingPrice: 29999,
    imageUrl: '/assets/tours/singapore.jpg',
    summary:
      'Marina Bay waterfront, Gardens by the Bay Supertrees, Sentosa Island, and curated family attractions.',
    packageUrl: '',
  },
] as const;

const ACTIVE_TOUR_SLUGS = DEFAULT_TOUR_PACKAGES.map((p) => p.slug);

export async function getTourPackages() {
  try {
    await db
      .insert(tourPackages)
      .values([...DEFAULT_TOUR_PACKAGES])
      .onConflictDoNothing({ target: tourPackages.slug });

    const rows = await db
      .select()
      .from(tourPackages)
      .where(inArray(tourPackages.slug, [...ACTIVE_TOUR_SLUGS]));

    const slugOrder = new Map<string, number>(
      DEFAULT_TOUR_PACKAGES.map((pkg, index) => [pkg.slug, index]),
    );
    return rows.sort(
      (a, b) => (slugOrder.get(a.slug) ?? 99) - (slugOrder.get(b.slug) ?? 99),
    );
  } catch (error) {
    console.error('Database query failed (getTourPackages):', error);
    throw new Error('Failed to load destination packages.', { cause: error });
  }
}

export async function updateTourPackage(
  id: number,
  patch: {
    name: string;
    startingPrice: number;
    imageUrl: string;
    summary: string;
    packageUrl: string;
  },
) {
  try {
    const updated = await db
      .update(tourPackages)
      .set({
        name: patch.name,
        startingPrice: patch.startingPrice,
        imageUrl: patch.imageUrl,
        summary: patch.summary,
        packageUrl: patch.packageUrl,
        updatedAt: new Date(),
      })
      .where(eq(tourPackages.id, id))
      .returning();

    return updated[0] ?? null;
  } catch (error) {
    console.error('Database update failed (updateTourPackage):', error);
    throw new Error('Failed to update tour package.', { cause: error });
  }
}

export async function createTourEnquiry(input: {
  packageId: number;
  fullName: string;
  mobileNumber: string;
  city: string;
  travelers: number;
  preferredMonth: string;
  notes: string;
}) {
  try {
    const pkgRows = await db
      .select()
      .from(tourPackages)
      .where(eq(tourPackages.id, input.packageId))
      .limit(1);

    if (pkgRows.length === 0) {
      return null;
    }

    const enquiryCode = generateCode('ENQ', 6);
    const inserted = await db
      .insert(tourEnquiries)
      .values({
        enquiryCode,
        packageId: pkgRows[0]!.id,
        packageName: pkgRows[0]!.name,
        fullName: input.fullName,
        mobileNumber: input.mobileNumber,
        city: input.city,
        travelers: input.travelers,
        preferredMonth: input.preferredMonth,
        notes: input.notes,
      })
      .returning();

    return inserted[0]!;
  } catch (error) {
    console.error('Database insert failed (createTourEnquiry):', error);
    throw new Error('Failed to submit package enquiry.', { cause: error });
  }
}

export async function listTourEnquiries(limitCount = 50) {
  try {
    return await db
      .select()
      .from(tourEnquiries)
      .orderBy(desc(tourEnquiries.createdAt))
      .limit(limitCount);
  } catch (error) {
    console.error('Database query failed (listTourEnquiries):', error);
    throw new Error('Failed to load tour enquiries.', { cause: error });
  }
}
