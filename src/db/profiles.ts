import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { userProfiles, type UserProfileRow } from './schema.ts';
import type { ProfileCustomizationDraft } from '../logic/profileCustomization.ts';
import { formatSafePgError, withDbRetry } from '../logic/dbResilience.ts';

export async function getUserProfileByUid(uid: string): Promise<UserProfileRow | null> {
  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.uid, uid))
        .limit(1)
    );
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database profile fetch failed:', formatSafePgError(error));
    throw new Error('Failed to load profile from database.');
  }
}

export async function upsertUserProfile(
  uid: string,
  payload: ProfileCustomizationDraft
): Promise<UserProfileRow> {
  try {
    const now = new Date();
    const rows = await withDbRetry(() =>
      db
        .insert(userProfiles)
        .values({
          uid,
          username: payload.username,
          displayName: payload.displayName,
          bio: payload.bio,
          avatarUrl: payload.avatarUrl,
          bannerUrl: payload.bannerUrl,
          bannerPreset: payload.bannerPreset,
          locationLabel: payload.locationLabel,
          interestTags: payload.interestTags,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: userProfiles.uid,
          set: {
            username: payload.username,
            displayName: payload.displayName,
            bio: payload.bio,
            avatarUrl: payload.avatarUrl,
            bannerUrl: payload.bannerUrl,
            bannerPreset: payload.bannerPreset,
            locationLabel: payload.locationLabel,
            interestTags: payload.interestTags,
            updatedAt: now,
          },
        })
        .returning()
    );
    return rows[0];
  } catch (error) {
    console.error('Database profile upsert failed:', formatSafePgError(error));
    throw new Error('Failed to save profile to database.');
  }
}
