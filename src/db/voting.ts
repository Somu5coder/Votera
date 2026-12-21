import crypto from 'crypto';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { candidates, elections, users, votes } from './schema.ts';
import type {
  CandidateSummary,
  CitizenshipDocType,
  CitizenshipProfile,
  CitizenshipSubmissionPayload,
  CreateElectionPayload,
  ElectionSummary,
  UserVoteHistoryItem,
  VoteReceipt,
} from '../types.ts';

const ALLOWED_DOC_TYPES = new Set<CitizenshipDocType>([
  'national_id',
  'passport',
  'voter_id',
  'drivers_license',
]);

const ALLOWED_PROOF_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_PROOF_BYTES = 1.5 * 1024 * 1024;

export function formatCitizenshipProfile(
  user: typeof users.$inferSelect,
): CitizenshipProfile {
  return {
    status: user.citizenshipStatus === 'verified' ? 'verified' : 'pending',
    legalName: user.legalName ?? null,
    country: user.citizenshipCountry ?? null,
    documentType:
      user.documentType &&
      ALLOWED_DOC_TYPES.has(user.documentType as CitizenshipDocType)
        ? (user.documentType as CitizenshipDocType)
        : null,
    documentLast4: user.documentLast4 ?? null,
    proofFileName: user.proofFileName ?? null,
    proofFileType: user.proofFileType ?? null,
    proofFileSize: user.proofFileSize ?? null,
    verifiedAt: user.citizenshipVerifiedAt
      ? user.citizenshipVerifiedAt.toISOString()
      : null,
  };
}

export async function submitCitizenshipProof(
  uid: string,
  email: string,
  displayName: string | undefined,
  photoUrl: string | undefined,
  payload: CitizenshipSubmissionPayload,
): Promise<CitizenshipProfile> {
  const user = await getOrCreateUser(uid, email, displayName, photoUrl);

  const legalName = payload.legalName.trim();
  const country = payload.country.trim();
  const normalizedDocNumber = payload.documentNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  if (legalName.length < 2 || legalName.length > 120) {
    const err = new Error('Please enter your full legal name (2–120 characters).');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (country.length < 2 || country.length > 80) {
    const err = new Error('Please select your country of citizenship.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (!ALLOWED_DOC_TYPES.has(payload.documentType)) {
    const err = new Error('Please select a valid citizenship document type.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (normalizedDocNumber.length < 5 || normalizedDocNumber.length > 32) {
    const err = new Error('Please enter a valid document ID number (5–32 characters).');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (!payload.attested) {
    const err = new Error(
      'Please confirm that the submitted proof of citizenship is accurate.',
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const mime = payload.proofFileType.trim().toLowerCase();
  if (!ALLOWED_PROOF_MIMES.has(mime)) {
    const err = new Error('Upload a JPG, PNG, WebP image, or PDF document.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const expectedPrefix = `data:${mime};base64,`;
  if (!payload.proofDataUrl.startsWith(expectedPrefix)) {
    const err = new Error('Uploaded file format does not match the declared file type.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const base64Body = payload.proofDataUrl.slice(expectedPrefix.length);
  const fileBuffer = Buffer.from(base64Body, 'base64');
  if (fileBuffer.length === 0 || fileBuffer.length > MAX_PROOF_BYTES) {
    const err = new Error('Proof document must be a non-empty file under 1.5 MB.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const safeFileName = payload.proofFileName
    .replace(/[/\\]/g, '')
    .replace(/[^\w.\- ]/g, '_')
    .trim()
    .slice(0, 120) || 'citizenship-proof';

  const documentHash = crypto
    .createHash('sha256')
    .update(`${country.toLowerCase()}:${payload.documentType}:${normalizedDocNumber}`)
    .digest('hex');
  const documentLast4 = normalizedDocNumber.slice(-4);
  const proofFileChecksum = crypto
    .createHash('sha256')
    .update(fileBuffer)
    .digest('hex');

  try {
    const [existingWithDoc] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.documentHash, documentHash))
      .limit(1);

    if (existingWithDoc && existingWithDoc.id !== user.id) {
      const err = new Error(
        'This citizenship document is already registered with another account.',
      );
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }

    const [updated] = await db
      .update(users)
      .set({
        citizenshipStatus: 'verified',
        legalName,
        citizenshipCountry: country,
        documentType: payload.documentType,
        documentHash,
        documentLast4,
        proofFileName: safeFileName,
        proofFileType: mime,
        proofFileSize: fileBuffer.length,
        proofFileChecksum,
        citizenshipVerifiedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return formatCitizenshipProfile(updated);
  } catch (error: unknown) {
    const e = error as { statusCode?: number; code?: string; cause?: { code?: string } };
    if (e.statusCode) throw error;
    if (e.code === '23505' || e.cause?.code === '23505') {
      const dupErr = new Error(
        'This citizenship document is already registered with another account.',
      );
      (dupErr as Error & { statusCode?: number }).statusCode = 409;
      throw dupErr;
    }
    console.error('Citizenship proof update failed:', error);
    throw new Error('Could not save your citizenship proof right now.', {
      cause: error,
    });
  }
}

function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'election'}-${suffix}`;
}

export function computeReceiptHash(
  electionId: number,
  candidateId: number,
  uid: string,
  timestampIso: string,
): string {
  const nonce = crypto.randomBytes(8).toString('hex');
  const digest = crypto
    .createHash('sha256')
    .update(`${electionId}:${candidateId}:${uid}:${timestampIso}:${nonce}`)
    .digest('hex');
  return `VT-${digest.slice(0, 6).toUpperCase()}-${digest.slice(6, 12).toUpperCase()}-${digest.slice(12, 18).toUpperCase()}`;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string,
) {
  try {
    const [user] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'Voter',
        photoUrl: photoUrl || '',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          ...(photoUrl ? { photoUrl } : {}),
        },
      })
      .returning();
    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to verify your account right now.', { cause: error });
  }
}

export async function ensureSeedElections(): Promise<void> {
  try {
    const existing = await db
      .select({ id: elections.id })
      .from(elections)
      .limit(1);

    if (existing.length > 0) {
      return;
    }

    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const in21Days = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await db.transaction(async (tx) => {
      const check = await tx.select({ id: elections.id }).from(elections).limit(1);
      if (check.length > 0) return;

      const [civicElection] = await tx
        .insert(elections)
        .values({
          slug: 'metro-civic-board-2026',
          title: 'Metro Civic Planning Board Chair',
          description:
            'Select the incoming chair to lead public transit electrification, pedestrian corridor upgrades, and open civic budgeting for the 2026–2028 term.',
          category: 'Civic',
          status: 'open',
          bannerUrl: '/src/assets/images/hero_civic_hall_1797615351134.jpg',
          endsAt: in14Days,
        })
        .returning();

      await tx.insert(candidates).values([
        {
          electionId: civicElection.id,
          name: 'Elena Rostova',
          partyOrRole: 'Transit First Coalition',
          manifesto:
            'Expand dedicated bus rapid transit corridors by 40%, introduce capped daily fares, and publish monthly neighborhood budget audits online.',
          avatarUrl: '/src/assets/images/candidate_elena_1797615350005.jpg',
          accentColor: '#1D4ED8',
          sortOrder: 0,
        },
        {
          electionId: civicElection.id,
          name: 'Marcus Vance',
          partyOrRole: 'Modern Infrastructure Alliance',
          manifesto:
            'Prioritize bridge seismic retrofits, unified contactless rail ticketing, and electric charging hubs at every regional park-and-ride lot.',
          avatarUrl: '/src/assets/images/candidate_marcus_1797615351059.jpg',
          accentColor: '#0F766E',
          sortOrder: 1,
        },
        {
          electionId: civicElection.id,
          name: 'Sofia Mendoza',
          partyOrRole: 'Green Neighborhoods Initiative',
          manifesto:
            'Convert underused surface lots into shaded pocket parks, expand protected cycling lanes, and mandate net-zero energy for new civic buildings.',
          avatarUrl: '/src/assets/images/candidate_sofia_1797615352845.jpg',
          accentColor: '#4338CA',
          sortOrder: 2,
        },
      ]);

      const [techElection] = await tx
        .insert(elections)
        .values({
          slug: 'university-tech-council-2026',
          title: 'University Technology Council Representative',
          description:
            'Elect the student representative overseeing campus compute grants, open hardware labs, and digital accessibility standards across departments.',
          category: 'Campus',
          status: 'open',
          bannerUrl: null,
          endsAt: in21Days,
        })
        .returning();

      await tx.insert(candidates).values([
        {
          electionId: techElection.id,
          name: 'Priya Nair',
          partyOrRole: 'Computer Science Senior Fellow',
          manifesto:
            'Open 24/7 booking for GPU research clusters, host monthly peer security workshops, and standardize screen-reader audits for course portals.',
          avatarUrl: '/src/assets/images/candidate_priya_1797615353158.jpg',
          accentColor: '#1D4ED8',
          sortOrder: 0,
        },
        {
          electionId: techElection.id,
          name: 'Kenji Takahashi',
          partyOrRole: 'Systems & Open Source Lead',
          manifesto:
            'Fund student-maintained campus APIs, expand soldering and robotics bench hours, and introduce micro-grants for open educational tools.',
          avatarUrl: '/src/assets/images/candidate_kenji_1797615353251.jpg',
          accentColor: '#0F766E',
          sortOrder: 1,
        },
        {
          electionId: techElection.id,
          name: 'Daniel Brooks',
          partyOrRole: 'Human-Centered Design Rep',
          manifesto:
            'Simplify campus single-sign-on flows, upgrade quiet studio displays, and build transparent semester feedback loops with IT leadership.',
          avatarUrl: null,
          accentColor: '#B45309',
          sortOrder: 2,
        },
      ]);

      const [architectureElection] = await tx
        .insert(elections)
        .values({
          slug: 'engineering-guild-roadmap-2026',
          title: 'Engineering Guild Q1 Priority Vote',
          description:
            'Vote on the single highest-impact engineering initiative to fund for the upcoming quarter across our developer platform team.',
          category: 'Product',
          status: 'open',
          bannerUrl: null,
          endsAt: in30Days,
        })
        .returning();

      await tx.insert(candidates).values([
        {
          electionId: architectureElection.id,
          name: 'Zero-Downtime Schema Migrations',
          partyOrRole: 'Database Reliability Track',
          manifesto:
            'Automate shadow-table backfills, lock-timeout guards, and rollback snapshots across production database deployment pipelines.',
          avatarUrl: null,
          accentColor: '#1D4ED8',
          sortOrder: 0,
        },
        {
          electionId: architectureElection.id,
          name: 'End-to-End Performance Telemetry',
          partyOrRole: 'Observability Track',
          manifesto:
            'Roll out distributed tracing and query flamegraphs to cut p95 API latency below 120ms for every public endpoint.',
          avatarUrl: null,
          accentColor: '#0F766E',
          sortOrder: 1,
        },
        {
          electionId: architectureElection.id,
          name: 'Accessibility & Motion Audit',
          partyOrRole: 'Design Systems Track',
          manifesto:
            'Upgrade keyboard navigation, high-contrast tokens, and reduced-motion fallbacks across all interactive web components.',
          avatarUrl: null,
          accentColor: '#4338CA',
          sortOrder: 2,
        },
      ]);
    });
  } catch (error) {
    console.error('Seed elections check failed:', error);
    // Do not throw so normal reads can surface sanitized errors cleanly if DB is unavailable
  }
}

export async function listElections(viewerUid?: string): Promise<ElectionSummary[]> {
  try {
    await ensureSeedElections();

    const electionRows = await db
      .select()
      .from(elections)
      .orderBy(asc(elections.id));

    if (electionRows.length === 0) {
      return [];
    }

    const candidateRows = await db
      .select()
      .from(candidates)
      .orderBy(asc(candidates.sortOrder), asc(candidates.id));

    const voteCounts = await db
      .select({
        electionId: votes.electionId,
        candidateId: votes.candidateId,
        count: sql<number>`count(*)::int`,
      })
      .from(votes)
      .groupBy(votes.electionId, votes.candidateId);

    const countMap = new Map<number, number>();
    const electionTotalMap = new Map<number, number>();
    for (const row of voteCounts) {
      const c = Number(row.count);
      countMap.set(row.candidateId, c);
      electionTotalMap.set(
        row.electionId,
        (electionTotalMap.get(row.electionId) ?? 0) + c,
      );
    }

    let viewerUserId: number | null = null;
    const viewerVotesMap = new Map<
      number,
      { candidateId: number; receiptHash: string; castAt: Date }
    >();

    if (viewerUid) {
      const [viewer] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.uid, viewerUid))
        .limit(1);

      if (viewer) {
        viewerUserId = viewer.id;
        const userVotes = await db
          .select({
            electionId: votes.electionId,
            candidateId: votes.candidateId,
            receiptHash: votes.receiptHash,
            castAt: votes.castAt,
          })
          .from(votes)
          .where(eq(votes.userId, viewer.id));

        for (const v of userVotes) {
          viewerVotesMap.set(v.electionId, {
            candidateId: v.candidateId,
            receiptHash: v.receiptHash,
            castAt: v.castAt,
          });
        }
      }
    }

    const candidatesByElection = new Map<number, CandidateSummary[]>();
    for (const cand of candidateRows) {
      const total = electionTotalMap.get(cand.electionId) ?? 0;
      const voteCount = countMap.get(cand.id) ?? 0;
      const percentage = total > 0 ? Math.round((voteCount / total) * 1000) / 10 : 0;

      const list = candidatesByElection.get(cand.electionId) ?? [];
      list.push({
        id: cand.id,
        electionId: cand.electionId,
        name: cand.name,
        partyOrRole: cand.partyOrRole,
        manifesto: cand.manifesto,
        avatarUrl: cand.avatarUrl,
        accentColor: cand.accentColor,
        sortOrder: cand.sortOrder,
        voteCount,
        percentage,
      });
      candidatesByElection.set(cand.electionId, list);
    }

    return electionRows.map((el) => {
      const userVote = viewerVotesMap.get(el.id);
      return {
        id: el.id,
        slug: el.slug,
        title: el.title,
        description: el.description,
        category: el.category,
        status: el.status === 'closed' ? 'closed' : 'open',
        bannerUrl: el.bannerUrl,
        endsAt: el.endsAt.toISOString(),
        createdAt: el.createdAt.toISOString(),
        totalVotes: electionTotalMap.get(el.id) ?? 0,
        isOwner: viewerUserId !== null && el.createdByUserId === viewerUserId,
        hasVoted: Boolean(userVote),
        userVoteCandidateId: userVote ? userVote.candidateId : null,
        userReceiptHash: userVote ? userVote.receiptHash : null,
        userVotedAt: userVote ? userVote.castAt.toISOString() : null,
        candidates: candidatesByElection.get(el.id) ?? [],
      };
    });
  } catch (error) {
    console.error('Failed to list elections:', error);
    throw new Error('Could not load elections right now.', { cause: error });
  }
}

export async function castBallot(
  uid: string,
  email: string,
  displayName: string | undefined,
  photoUrl: string | undefined,
  electionId: number,
  candidateId: number,
): Promise<VoteReceipt> {
  const user = await getOrCreateUser(uid, email, displayName, photoUrl);

  if (user.citizenshipStatus !== 'verified') {
    const err = new Error(
      'Please submit your proof of citizenship before casting a vote.',
    );
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  try {
    return await db.transaction(async (tx) => {
      const [election] = await tx
        .select()
        .from(elections)
        .where(eq(elections.id, electionId))
        .limit(1);

      if (!election) {
        const err = new Error('Election not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }

      if (election.status !== 'open') {
        const err = new Error('This election is closed and no longer accepts votes.');
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const [candidate] = await tx
        .select()
        .from(candidates)
        .where(
          and(
            eq(candidates.id, candidateId),
            eq(candidates.electionId, electionId),
          ),
        )
        .limit(1);

      if (!candidate) {
        const err = new Error('Selected candidate does not belong to this election.');
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const [existingVote] = await tx
        .select({ id: votes.id })
        .from(votes)
        .where(and(eq(votes.electionId, electionId), eq(votes.userId, user.id)))
        .limit(1);

      if (existingVote) {
        const err = new Error('You have already cast a ballot in this election.');
        (err as Error & { statusCode?: number }).statusCode = 409;
        throw err;
      }

      const nowIso = new Date().toISOString();
      const receiptHash = computeReceiptHash(electionId, candidateId, uid, nowIso);

      const [inserted] = await tx
        .insert(votes)
        .values({
          electionId,
          candidateId,
          userId: user.id,
          receiptHash,
        })
        .returning();

      return {
        electionId: election.id,
        electionTitle: election.title,
        candidateId: candidate.id,
        candidateName: candidate.name,
        receiptHash: inserted.receiptHash,
        castAt: inserted.castAt.toISOString(),
      };
    });
  } catch (error: unknown) {
    const e = error as { statusCode?: number; code?: string; cause?: { code?: string } };
    if (e.statusCode) {
      throw error;
    }
    if (e.code === '23505' || e.cause?.code === '23505') {
      const conflictErr = new Error('You have already cast a ballot in this election.');
      (conflictErr as Error & { statusCode?: number }).statusCode = 409;
      throw conflictErr;
    }
    console.error('Failed to cast ballot:', error);
    throw new Error('Could not record your vote. Please try again.', { cause: error });
  }
}

export async function getUserVoteHistory(uid: string): Promise<UserVoteHistoryItem[]> {
  try {
    const rows = await db
      .select({
        id: votes.id,
        electionId: elections.id,
        electionTitle: elections.title,
        electionCategory: elections.category,
        electionStatus: elections.status,
        candidateId: candidates.id,
        candidateName: candidates.name,
        partyOrRole: candidates.partyOrRole,
        accentColor: candidates.accentColor,
        receiptHash: votes.receiptHash,
        castAt: votes.castAt,
      })
      .from(votes)
      .innerJoin(users, eq(votes.userId, users.id))
      .innerJoin(elections, eq(votes.electionId, elections.id))
      .innerJoin(candidates, eq(votes.candidateId, candidates.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(votes.castAt));

    return rows.map((r) => ({
      ...r,
      castAt: r.castAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to load user vote history:', error);
    throw new Error('Could not load your voting receipts right now.', {
      cause: error,
    });
  }
}

export async function createElectionWithCandidates(
  uid: string,
  email: string,
  displayName: string | undefined,
  photoUrl: string | undefined,
  payload: CreateElectionPayload,
) {
  const user = await getOrCreateUser(uid, email, displayName, photoUrl);
  const endsAtDate = new Date(payload.endsAt);
  if (Number.isNaN(endsAtDate.getTime())) {
    const err = new Error('Please choose a valid closing date.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(elections)
        .values({
          slug: generateSlug(payload.title),
          title: payload.title.trim(),
          description: payload.description.trim(),
          category: payload.category.trim() || 'Community',
          status: 'open',
          bannerUrl: null,
          endsAt: endsAtDate,
          createdByUserId: user.id,
        })
        .returning();

      await tx.insert(candidates).values(
        payload.candidates.map((cand, index) => ({
          electionId: created.id,
          name: cand.name.trim(),
          partyOrRole: cand.partyOrRole.trim() || 'Candidate',
          manifesto: cand.manifesto.trim() || 'Candidate statement pending.',
          avatarUrl: null,
          accentColor: cand.accentColor || '#1D4ED8',
          sortOrder: index,
        })),
      );

      return created;
    });
  } catch (error) {
    console.error('Failed to create election:', error);
    throw new Error('Could not create the election. Please try again.', {
      cause: error,
    });
  }
}

export async function updateElectionStatus(
  uid: string,
  electionId: number,
  status: 'open' | 'closed',
) {
  try {
    const [owner] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (!owner) {
      const err = new Error('User record not found.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const [election] = await db
      .select()
      .from(elections)
      .where(eq(elections.id, electionId))
      .limit(1);

    if (!election) {
      const err = new Error('Election not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (election.createdByUserId !== owner.id && owner.role !== 'admin') {
      const err = new Error('Only the election creator can change its status.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const [updated] = await db
      .update(elections)
      .set({ status })
      .where(eq(elections.id, electionId))
      .returning();

    return updated;
  } catch (error: unknown) {
    const e = error as { statusCode?: number };
    if (e.statusCode) throw error;
    console.error('Failed to update election status:', error);
    throw new Error('Could not update the election status.', { cause: error });
  }
}

export async function deleteElectionByOwner(uid: string, electionId: number) {
  try {
    const [owner] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (!owner) {
      const err = new Error('User record not found.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const [election] = await db
      .select()
      .from(elections)
      .where(eq(elections.id, electionId))
      .limit(1);

    if (!election) {
      const err = new Error('Election not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (election.createdByUserId !== owner.id && owner.role !== 'admin') {
      const err = new Error('Only the election creator can delete this election.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    await db.delete(elections).where(eq(elections.id, electionId));
  } catch (error: unknown) {
    const e = error as { statusCode?: number };
    if (e.statusCode) throw error;
    console.error('Failed to delete election:', error);
    throw new Error('Could not delete the election.', { cause: error });
  }
}

export async function verifyReceiptByHash(receiptHash: string) {
  const normalized = receiptHash.trim().toUpperCase();
  if (!normalized || normalized.length < 8) {
    return null;
  }

  try {
    const [row] = await db
      .select({
        receiptHash: votes.receiptHash,
        castAt: votes.castAt,
        electionId: elections.id,
        electionTitle: elections.title,
        electionCategory: elections.category,
        electionStatus: elections.status,
        candidateName: candidates.name,
        partyOrRole: candidates.partyOrRole,
        accentColor: candidates.accentColor,
      })
      .from(votes)
      .innerJoin(elections, eq(votes.electionId, elections.id))
      .innerJoin(candidates, eq(votes.candidateId, candidates.id))
      .where(eq(votes.receiptHash, normalized))
      .limit(1);

    if (!row) return null;
    return {
      ...row,
      castAt: row.castAt.toISOString(),
    };
  } catch (error) {
    console.error('Receipt verification query failed:', error);
    throw new Error('Could not verify receipt right now.', { cause: error });
  }
}

