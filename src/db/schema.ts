import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const participants = pgTable('participants', {
  id: serial('id').primaryKey(),
  participantCode: text('participant_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  mobileNumber: text('mobile_number').notNull(),
  city: text('city').notNull().default('Not Specified'),
  instagramFollowConfirmed: boolean('instagram_follow_confirmed').notNull().default(false),
  instagramFollowConfirmedAt: timestamp('instagram_follow_confirmed_at', { withTimezone: true }),
  consentAccepted: boolean('consent_accepted').notNull().default(true),
  consentTimestamp: timestamp('consent_timestamp', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const gameAttempts = pgTable('game_attempts', {
  id: serial('id').primaryKey(),
  attemptCode: text('attempt_code').notNull().unique(),
  participantId: integer('participant_id')
    .notNull()
    .references(() => participants.id, { onDelete: 'cascade' }),
  actualElapsedMs: integer('actual_elapsed_ms').notNull(),
  displayedTime: text('displayed_time').notNull(),
  differenceMs: integer('difference_ms').notNull(),
  status: text('status').notNull(), // 'EARLY' | 'LATE' | 'EXACT'
  wasBackgrounded: boolean('was_backgrounded').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const challengeSettings = pgTable('challenge_settings', {
  id: integer('id').primaryKey(),
  preventDuplicateRegistration: boolean('prevent_duplicate_registration').notNull().default(true),
  instagramProfileUrl: text('instagram_profile_url')
    .notNull()
    .default('https://www.instagram.com/goimomiholidays/'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tourPackages = pgTable('tour_packages', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(), // 'DOMESTIC' | 'INTERNATIONAL'
  sortOrder: integer('sort_order').notNull().default(1),
  name: text('name').notNull(),
  startingPrice: integer('starting_price').notNull(),
  imageUrl: text('image_url').notNull(),
  summary: text('summary').notNull().default(''),
  packageUrl: text('package_url').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tourEnquiries = pgTable('tour_enquiries', {
  id: serial('id').primaryKey(),
  enquiryCode: text('enquiry_code').notNull().unique(),
  packageId: integer('package_id')
    .notNull()
    .references(() => tourPackages.id, { onDelete: 'cascade' }),
  packageName: text('package_name').notNull(),
  fullName: text('full_name').notNull(),
  mobileNumber: text('mobile_number').notNull(),
  city: text('city').notNull().default(''),
  travelers: integer('travelers').notNull().default(2),
  preferredMonth: text('preferred_month').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const participantsRelations = relations(participants, ({ many }) => ({
  attempts: many(gameAttempts),
}));

export const gameAttemptsRelations = relations(gameAttempts, ({ one }) => ({
  participant: one(participants, {
    fields: [gameAttempts.participantId],
    references: [participants.id],
  }),
}));

export const tourPackagesRelations = relations(tourPackages, ({ many }) => ({
  enquiries: many(tourEnquiries),
}));

export const tourEnquiriesRelations = relations(tourEnquiries, ({ one }) => ({
  tourPackage: one(tourPackages, {
    fields: [tourEnquiries.packageId],
    references: [tourPackages.id],
  }),
}));
