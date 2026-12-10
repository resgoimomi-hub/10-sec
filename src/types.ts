import type { AttemptStatus } from './lib/timing.ts';

export interface ParticipantSession {
  id: number;
  participantCode: string;
  fullName: string;
  city?: string;
  createdAt: string;
}

export interface AttemptRecord {
  id: number;
  attemptCode: string;
  actualElapsedMs: number;
  displayedTime: string;
  differenceMs: number;
  status: AttemptStatus;
  wasBackgrounded?: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  attemptCode: string;
  participantCode: string;
  fullName: string;
  actualElapsedMs: number;
  displayedTime: string;
  differenceMs: number;
  status: AttemptStatus;
  createdAt: string;
}

export interface AdminStats {
  totalParticipants: number;
  totalAttempts: number;
  exactAttempts: number;
  earlyStops: number;
  lateStops: number;
}

export interface CityStat {
  city: string;
  count: number;
}

export interface AdminParticipant {
  id: number;
  participantCode: string;
  fullName: string;
  mobileNumber: string;
  city: string;
  instagramFollowConfirmed: boolean;
  instagramFollowConfirmedAt: string | null;
  consentAccepted: boolean;
  createdAt: string;
  attemptCount: number;
  bestAttempt: {
    attemptCode: string;
    actualElapsedMs: number;
    displayedTime: string;
    differenceMs: number;
    status: AttemptStatus;
    createdAt: string;
  } | null;
  attempts: AttemptRecord[];
}

export interface AdminRecord {
  id: number;
  email: string;
  displayName: string | null;
  createdAt: string;
}

export type TourCategory = 'DOMESTIC' | 'INTERNATIONAL';

export interface TourPackage {
  id: number;
  slug: string;
  category: TourCategory;
  sortOrder: number;
  name: string;
  startingPrice: number;
  imageUrl: string;
  summary: string;
  packageUrl: string;
  updatedAt: string;
}

export interface TourEnquiry {
  id: number;
  enquiryCode: string;
  packageId: number;
  packageName: string;
  fullName: string;
  mobileNumber: string;
  city: string;
  travelers: number;
  preferredMonth: string;
  notes: string;
  createdAt: string;
}

export interface AdminDashboardPayload {
  stats: AdminStats;
  cityStats: CityStat[];
  availableCities: string[];
  settings: {
    preventDuplicateRegistration: boolean;
    instagramProfileUrl: string;
  };
  participants: AdminParticipant[];
  admins: AdminRecord[];
  tourPackages: TourPackage[];
  tourEnquiries: TourEnquiry[];
}
