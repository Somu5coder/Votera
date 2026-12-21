import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  castBallot,
  createElectionWithCandidates,
  deleteElectionByOwner,
  formatCitizenshipProfile,
  getOrCreateUser,
  getUserVoteHistory,
  listElections,
  submitCitizenshipProof,
  updateElectionStatus,
  verifyReceiptByHash,
} from './src/db/voting.ts';
import {
  optionalAuth,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import type {
  CitizenshipSubmissionPayload,
  CreateElectionPayload,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '3mb' }));

// Sync authenticated voter profile
app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const dbUser = await getOrCreateUser(
      user.uid,
      user.email ?? '',
      user.name,
      user.picture,
    );
    res.json({
      user: {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
        photoUrl: dbUser.photoUrl,
        role: dbUser.role,
      },
      citizenship: formatCitizenshipProfile(dbUser),
    });
  } catch (error: unknown) {
    console.error('Auth sync error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to sync account.';
    res.status(500).json({ error: message });
  }
});

// Submit proof of citizenship for the authenticated user
app.post(
  '/api/citizenship/submit',
  requireAuth,
  async (req: AuthRequest, res) => {
    const body = req.body as Partial<CitizenshipSubmissionPayload>;
    const payload: CitizenshipSubmissionPayload = {
      legalName: typeof body.legalName === 'string' ? body.legalName : '',
      country: typeof body.country === 'string' ? body.country : '',
      documentType:
        typeof body.documentType === 'string'
          ? (body.documentType as CitizenshipSubmissionPayload['documentType'])
          : 'national_id',
      documentNumber:
        typeof body.documentNumber === 'string' ? body.documentNumber : '',
      proofFileName:
        typeof body.proofFileName === 'string' ? body.proofFileName : '',
      proofFileType:
        typeof body.proofFileType === 'string' ? body.proofFileType : '',
      proofDataUrl:
        typeof body.proofDataUrl === 'string' ? body.proofDataUrl : '',
      attested: body.attested === true,
    };

    try {
      const user = req.user!;
      const citizenship = await submitCitizenshipProof(
        user.uid,
        user.email ?? '',
        user.name,
        user.picture,
        payload,
      );
      res.status(200).json({ citizenship });
    } catch (error: unknown) {
      const e = error as { statusCode?: number; message?: string };
      res.status(e.statusCode ?? 500).json({
        error: e.message || 'Could not save citizenship proof.',
      });
    }
  },
);

// List elections with live tallies & viewer's own vote status if signed in
app.get('/api/elections', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const elections = await listElections(req.user?.uid);
    res.json({ elections });
  } catch (error: unknown) {
    console.error('GET /api/elections error:', error);
    const message =
      error instanceof Error ? error.message : 'Could not load elections.';
    res.status(500).json({ error: message });
  }
});

// Cast a single verified ballot in an election
app.post(
  '/api/elections/:electionId/vote',
  requireAuth,
  async (req: AuthRequest, res) => {
    const electionId = Number(req.params['electionId']);
    const candidateId = Number(req.body?.candidateId);

    if (!Number.isInteger(electionId) || electionId <= 0) {
      res.status(400).json({ error: 'Invalid election ID.' });
      return;
    }
    if (!Number.isInteger(candidateId) || candidateId <= 0) {
      res.status(400).json({ error: 'Please select a valid candidate.' });
      return;
    }

    try {
      const user = req.user!;
      const receipt = await castBallot(
        user.uid,
        user.email ?? '',
        user.name,
        user.picture,
        electionId,
        candidateId,
      );
      res.status(201).json({ receipt });
    } catch (error: unknown) {
      const e = error as { statusCode?: number; message?: string };
      const status = e.statusCode ?? 500;
      const message =
        e.message || 'Unable to record your ballot. Please try again.';
      res.status(status).json({ error: message });
    }
  },
);

// Create a new election with candidates
app.post('/api/elections', requireAuth, async (req: AuthRequest, res) => {
  const body = req.body as Partial<CreateElectionPayload>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description =
    typeof body.description === 'string' ? body.description.trim() : '';
  const category =
    typeof body.category === 'string' ? body.category.trim() : 'Community';
  const endsAt = typeof body.endsAt === 'string' ? body.endsAt : '';
  const rawCandidates = Array.isArray(body.candidates) ? body.candidates : [];

  if (title.length < 4 || title.length > 160) {
    res
      .status(400)
      .json({ error: 'Election title must be between 4 and 160 characters.' });
    return;
  }
  if (description.length < 8 || description.length > 600) {
    res.status(400).json({
      error: 'Please enter a short description (8–600 characters).',
    });
    return;
  }

  const validCandidates = rawCandidates
    .map((c) => ({
      name: typeof c?.name === 'string' ? c.name.trim() : '',
      partyOrRole:
        typeof c?.partyOrRole === 'string' ? c.partyOrRole.trim() : '',
      manifesto: typeof c?.manifesto === 'string' ? c.manifesto.trim() : '',
      accentColor:
        typeof c?.accentColor === 'string' &&
        /^#[0-9A-Fa-f]{6}$/.test(c.accentColor)
          ? c.accentColor
          : '#1D4ED8',
    }))
    .filter((c) => c.name.length >= 2);

  if (validCandidates.length < 2) {
    res
      .status(400)
      .json({ error: 'Add at least two candidates or ballot choices.' });
    return;
  }
  if (validCandidates.length > 8) {
    res
      .status(400)
      .json({ error: 'An election can have at most 8 candidates.' });
    return;
  }

  try {
    const user = req.user!;
    const created = await createElectionWithCandidates(
      user.uid,
      user.email ?? '',
      user.name,
      user.picture,
      {
        title,
        description,
        category,
        endsAt,
        candidates: validCandidates,
      },
    );
    res.status(201).json({ election: created });
  } catch (error: unknown) {
    const e = error as { statusCode?: number; message?: string };
    res.status(e.statusCode ?? 500).json({
      error: e.message || 'Could not create election.',
    });
  }
});

// Toggle election open/closed status (owner only)
app.patch(
  '/api/elections/:electionId/status',
  requireAuth,
  async (req: AuthRequest, res) => {
    const electionId = Number(req.params['electionId']);
    const status = req.body?.status;

    if (!Number.isInteger(electionId) || electionId <= 0) {
      res.status(400).json({ error: 'Invalid election ID.' });
      return;
    }
    if (status !== 'open' && status !== 'closed') {
      res.status(400).json({ error: 'Status must be "open" or "closed".' });
      return;
    }

    try {
      const updated = await updateElectionStatus(
        req.user!.uid,
        electionId,
        status,
      );
      res.json({ election: updated });
    } catch (error: unknown) {
      const e = error as { statusCode?: number; message?: string };
      res.status(e.statusCode ?? 500).json({
        error: e.message || 'Could not update election status.',
      });
    }
  },
);

// Delete election (owner only)
app.delete(
  '/api/elections/:electionId',
  requireAuth,
  async (req: AuthRequest, res) => {
    const electionId = Number(req.params['electionId']);
    if (!Number.isInteger(electionId) || electionId <= 0) {
      res.status(400).json({ error: 'Invalid election ID.' });
      return;
    }

    try {
      await deleteElectionByOwner(req.user!.uid, electionId);
      res.status(204).send();
    } catch (error: unknown) {
      const e = error as { statusCode?: number; message?: string };
      res.status(e.statusCode ?? 500).json({
        error: e.message || 'Could not delete election.',
      });
    }
  },
);

// Current voter's ballot receipt history
app.get('/api/my-votes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const history = await getUserVoteHistory(req.user!.uid);
    res.json({ history });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Could not load voting history.';
    res.status(500).json({ error: message });
  }
});

// Verify a ballot confirmation receipt hash without exposing voter identity
app.get('/api/receipts/:hash', async (req, res) => {
  const hash = String(req.params['hash'] || '').trim().toUpperCase();
  if (!/^VT-[A-Z0-9]{6}-[A-Z0-9]{6}-[A-Z0-9]{6}$/.test(hash)) {
    res.status(400).json({
      error: 'Enter a valid receipt format (VT-XXXXXX-XXXXXX-XXXXXX).',
    });
    return;
  }

  try {
    const receipt = await verifyReceiptByHash(hash);
    if (!receipt) {
      res.status(404).json({
        error: 'No recorded ballot matches this receipt hash.',
      });
      return;
    }
    res.json({ receipt });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Could not verify receipt.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Votera server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
