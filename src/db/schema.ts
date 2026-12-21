import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  role: text('role').notNull().default('voter'),
  citizenshipStatus: text('citizenship_status').notNull().default('pending'),
  legalName: text('legal_name'),
  citizenshipCountry: text('citizenship_country'),
  documentType: text('document_type'),
  documentHash: text('document_hash').unique(),
  documentLast4: text('document_last4'),
  proofFileName: text('proof_file_name'),
  proofFileType: text('proof_file_type'),
  proofFileSize: integer('proof_file_size'),
  proofFileChecksum: text('proof_file_checksum'),
  citizenshipVerifiedAt: timestamp('citizenship_verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const elections = pgTable('elections', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull().default('Governance'),
  status: text('status').notNull().default('open'),
  bannerUrl: text('banner_url'),
  endsAt: timestamp('ends_at').notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const candidates = pgTable('candidates', {
  id: serial('id').primaryKey(),
  electionId: integer('election_id')
    .references(() => elections.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  partyOrRole: text('party_or_role').notNull(),
  manifesto: text('manifesto').notNull(),
  avatarUrl: text('avatar_url'),
  accentColor: text('accent_color').notNull().default('#1D4ED8'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const votes = pgTable(
  'votes',
  {
    id: serial('id').primaryKey(),
    electionId: integer('election_id')
      .references(() => elections.id, { onDelete: 'cascade' })
      .notNull(),
    candidateId: integer('candidate_id')
      .references(() => candidates.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    receiptHash: text('receipt_hash').notNull().unique(),
    castAt: timestamp('cast_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('votes_election_user_unique').on(
      table.electionId,
      table.userId,
    ),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  electionsCreated: many(elections),
  votes: many(votes),
}));

export const electionsRelations = relations(elections, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [elections.createdByUserId],
    references: [users.id],
  }),
  candidates: many(candidates),
  votes: many(votes),
}));

export const candidatesRelations = relations(candidates, ({ one, many }) => ({
  election: one(elections, {
    fields: [candidates.electionId],
    references: [elections.id],
  }),
  votes: many(votes),
}));

export const votesRelations = relations(votes, ({ one }) => ({
  election: one(elections, {
    fields: [votes.electionId],
    references: [elections.id],
  }),
  candidate: one(candidates, {
    fields: [votes.candidateId],
    references: [candidates.id],
  }),
  voter: one(users, {
    fields: [votes.userId],
    references: [users.id],
  }),
}));
