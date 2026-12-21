export interface CandidateSummary {
  id: number;
  electionId: number;
  name: string;
  partyOrRole: string;
  manifesto: string;
  avatarUrl: string | null;
  accentColor: string;
  sortOrder: number;
  voteCount: number;
  percentage: number;
}

export interface ElectionSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: string;
  status: 'open' | 'closed';
  bannerUrl: string | null;
  endsAt: string;
  createdAt: string;
  totalVotes: number;
  isOwner: boolean;
  hasVoted: boolean;
  userVoteCandidateId: number | null;
  userReceiptHash: string | null;
  userVotedAt: string | null;
  candidates: CandidateSummary[];
}

export interface VoteReceipt {
  electionId: number;
  electionTitle: string;
  candidateId: number;
  candidateName: string;
  receiptHash: string;
  castAt: string;
}

export interface UserVoteHistoryItem {
  id: number;
  electionId: number;
  electionTitle: string;
  electionCategory: string;
  electionStatus: string;
  candidateId: number;
  candidateName: string;
  partyOrRole: string;
  accentColor: string;
  receiptHash: string;
  castAt: string;
}

export interface CreateElectionPayload {
  title: string;
  description: string;
  category: string;
  endsAt: string;
  candidates: Array<{
    name: string;
    partyOrRole: string;
    manifesto: string;
    accentColor: string;
  }>;
}

export interface VerifiedReceiptLookup {
  receiptHash: string;
  castAt: string;
  electionId: number;
  electionTitle: string;
  electionCategory: string;
  electionStatus: string;
  candidateName: string;
  partyOrRole: string;
  accentColor: string;
}

export type CitizenshipDocType =
  | 'national_id'
  | 'passport'
  | 'voter_id'
  | 'drivers_license';

export interface CitizenshipProfile {
  status: 'pending' | 'verified';
  legalName: string | null;
  country: string | null;
  documentType: CitizenshipDocType | null;
  documentLast4: string | null;
  proofFileName: string | null;
  proofFileType: string | null;
  proofFileSize: number | null;
  verifiedAt: string | null;
}

export interface CitizenshipSubmissionPayload {
  legalName: string;
  country: string;
  documentType: CitizenshipDocType;
  documentNumber: string;
  proofFileName: string;
  proofFileType: string;
  proofDataUrl: string;
  attested: boolean;
}


