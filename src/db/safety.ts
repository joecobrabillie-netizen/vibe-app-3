import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { safetyReports, userBlocks, userSafetySettings } from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  clampSafetySettingsForAge,
  getDefaultSafetySettings,
  type CommentPolicy,
  type CommunitiesVisibility,
  type DmPolicy,
  type ProfileVisibility,
  type SafetyReportInputPayload,
  type UserSafetySettings,
} from '../logic/safetyPolicy.ts';
import { getAgeGroup } from '../logic/vibeRules.ts';
import type { AgeGroup } from '../types/vibe.ts';

export interface SerializedSafetySnapshot {
  settings: UserSafetySettings;
  blockedUserIds: string[];
  ageGroup: AgeGroup;
  reportsCount: number;
}

export async function getUserSafetyRecord(
  uid: string,
  authoritativeBirthDate?: string
): Promise<{ snapshot: SerializedSafetySnapshot; storedBirthDate: string }> {
  const [settingsRows, blockRows, reportRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(userSafetySettings)
        .where(eq(userSafetySettings.uid, uid))
        .limit(1),
      db
        .select()
        .from(userBlocks)
        .where(eq(userBlocks.uid, uid))
        .orderBy(desc(userBlocks.createdAt)),
      db
        .select({ id: safetyReports.id })
        .from(safetyReports)
        .where(eq(safetyReports.reporterUid, uid)),
    ])
  );

  const row = settingsRows[0];
  const storedBirthDate = row?.birthDate || '';
  const effectiveBirthDate = authoritativeBirthDate || storedBirthDate;
  const { ageGroup } = getAgeGroup(effectiveBirthDate);

  const rawSettings: UserSafetySettings = row
    ? {
        profileVisibility: row.profileVisibility as ProfileVisibility,
        dmPolicy: row.dmPolicy as DmPolicy,
        commentPolicy: row.commentPolicy as CommentPolicy,
        communitiesVisibility: row.communitiesVisibility as CommunitiesVisibility,
        notifications: {
          messages: row.notifyMessages,
          comments: row.notifyComments,
          quests: row.notifyQuests,
          community: row.notifyCommunity,
        },
      }
    : getDefaultSafetySettings(ageGroup);

  const clamped = clampSafetySettingsForAge(rawSettings, ageGroup);

  return {
    storedBirthDate,
    snapshot: {
      settings: clamped,
      blockedUserIds: blockRows.map((b) => b.blockedUserId),
      ageGroup,
      reportsCount: reportRows.length,
    },
  };
}

export async function getUserSafetySnapshot(
  uid: string,
  authoritativeBirthDate?: string
): Promise<SerializedSafetySnapshot> {
  const { snapshot } = await getUserSafetyRecord(uid, authoritativeBirthDate);
  return snapshot;
}

export async function upsertUserSafetySettings(
  uid: string,
  birthDate: string,
  settings: UserSafetySettings
): Promise<SerializedSafetySnapshot> {
  const { ageGroup } = getAgeGroup(birthDate);
  const clamped = clampSafetySettingsForAge(settings, ageGroup);

  await withDbRetry(() =>
    db
      .insert(userSafetySettings)
      .values({
        uid,
        birthDate,
        profileVisibility: clamped.profileVisibility,
        dmPolicy: clamped.dmPolicy,
        commentPolicy: clamped.commentPolicy,
        communitiesVisibility: clamped.communitiesVisibility,
        notifyMessages: clamped.notifications.messages,
        notifyComments: clamped.notifications.comments,
        notifyQuests: clamped.notifications.quests,
        notifyCommunity: clamped.notifications.community,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSafetySettings.uid,
        set: {
          birthDate,
          profileVisibility: clamped.profileVisibility,
          dmPolicy: clamped.dmPolicy,
          commentPolicy: clamped.commentPolicy,
          communitiesVisibility: clamped.communitiesVisibility,
          notifyMessages: clamped.notifications.messages,
          notifyComments: clamped.notifications.comments,
          notifyQuests: clamped.notifications.quests,
          notifyCommunity: clamped.notifications.community,
          updatedAt: new Date(),
        },
      })
  );

  return getUserSafetySnapshot(uid, birthDate);
}

export async function addUserBlockInDb(
  uid: string,
  blockedUserId: string,
  authoritativeBirthDate?: string
): Promise<SerializedSafetySnapshot> {
  await withDbRetry(() =>
    db
      .insert(userBlocks)
      .values({
        uid,
        blockedUserId,
      })
      .onConflictDoNothing({
        target: [userBlocks.uid, userBlocks.blockedUserId],
      })
  );

  return getUserSafetySnapshot(uid, authoritativeBirthDate);
}

export async function removeUserBlockInDb(
  uid: string,
  blockedUserId: string,
  authoritativeBirthDate?: string
): Promise<SerializedSafetySnapshot> {
  await withDbRetry(() =>
    db
      .delete(userBlocks)
      .where(and(eq(userBlocks.uid, uid), eq(userBlocks.blockedUserId, blockedUserId)))
  );

  return getUserSafetySnapshot(uid, authoritativeBirthDate);
}

export async function createSafetyReportInDb(
  reporterUid: string,
  payload: SafetyReportInputPayload
) {
  const [inserted] = await withDbRetry(() =>
    db
      .insert(safetyReports)
      .values({
        reporterUid,
        targetId: payload.targetId,
        targetType: payload.targetType,
        targetAuthorId: payload.targetAuthorId,
        targetExcerpt: payload.targetExcerpt,
        reason: payload.reason,
        details: payload.details,
        status: 'pending',
      })
      .returning()
  );

  return {
    id: `sr_${inserted.id}`,
    reporterUid: inserted.reporterUid,
    targetId: inserted.targetId,
    targetType: inserted.targetType,
    targetAuthorId: inserted.targetAuthorId,
    reason: inserted.reason,
    status: inserted.status,
    createdAt: inserted.createdAt.toISOString(),
  };
}
