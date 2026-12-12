import type { User } from 'firebase/auth';
import type { SerializedProgressionSnapshot } from '../db/progression';
import type {
  CollectiveProofType,
  CreateCollectiveQuestInput,
} from '../logic/collectiveQuests';
import type { CreateSidequestInput, SidequestsSnapshotResponse } from '../logic/sidequests';

async function buildHeaders(firebaseUser: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchSidequestsSnapshot(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
}): Promise<SidequestsSnapshotResponse | null> {
  try {
    const endpoint = params.isGuest
      ? '/api/sidequests/public'
      : params.firebaseUser
        ? '/api/sidequests/me'
        : `/api/sidequests/demo/${encodeURIComponent(params.profileId)}`;
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const res = await fetch(endpoint, { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { snapshot?: SidequestsSnapshotResponse };
    return data.snapshot ?? null;
  } catch {
    return null;
  }
}

export interface SidequestMutationResult {
  ok: boolean;
  error?: string;
  statusCode?: number;
  questId?: string;
  rewardedCount?: number;
  snapshot?: SidequestsSnapshotResponse;
  progression?: SerializedProgressionSnapshot;
}

async function postSidequestAction(params: {
  firebaseUser: User | null;
  profileId: string;
  subpath: string;
  body?: unknown;
}): Promise<SidequestMutationResult> {
  try {
    const base = params.firebaseUser
      ? '/api/sidequests/me'
      : `/api/sidequests/demo/${encodeURIComponent(params.profileId)}`;
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(`${base}${params.subpath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params.body ?? {}),
    });
    const data = (await res.json()) as {
      error?: string;
      errorKey?: string;
      questId?: string;
      rewardedCount?: number;
      snapshot?: SidequestsSnapshotResponse;
      progression?: SerializedProgressionSnapshot;
    };
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        error: data.error || data.errorKey || 'request_failed',
      };
    }
    return {
      ok: true,
      questId: data.questId,
      rewardedCount: data.rewardedCount,
      snapshot: data.snapshot,
      progression: data.progression,
    };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}

export function joinSidequestInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/join`,
  });
}

export function advanceSidequestStepInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
  delta?: number;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/progress`,
    body: { delta: params.delta ?? 1 },
  });
}

export function completeSidequestInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/complete`,
  });
}

export function createSidequestInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  input: CreateSidequestInput;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: '',
    body: params.input,
  });
}

export function createCollectiveQuestInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  input: CreateCollectiveQuestInput;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: '/collective',
    body: params.input,
  });
}

export function joinCollectiveTeamInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/collective/join`,
  });
}

export function inviteCollectiveMembersInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
  targetIds: string[];
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/collective/invite`,
    body: { targetIds: params.targetIds },
  });
}

export function respondCollectiveInviteInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  inviteId: string;
  action: 'accept' | 'decline';
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/collective/invites/${encodeURIComponent(params.inviteId)}/respond`,
    body: { action: params.action },
  });
}

export function submitCollectiveContributionInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
  proofType: CollectiveProofType;
  proofSummary: string;
  stepsDelta?: number;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/collective/contribute`,
    body: {
      proofType: params.proofType,
      proofSummary: params.proofSummary,
      stepsDelta: params.stepsDelta ?? 1,
    },
  });
}

export function postCollectiveMessageInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
  body: string;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/collective/messages`,
    body: { body: params.body },
  });
}

export function validateCollectiveQuestInDbApi(params: {
  firebaseUser: User | null;
  profileId: string;
  questId: string;
}): Promise<SidequestMutationResult> {
  return postSidequestAction({
    firebaseUser: params.firebaseUser,
    profileId: params.profileId,
    subpath: `/${encodeURIComponent(params.questId)}/collective/validate`,
  });
}

