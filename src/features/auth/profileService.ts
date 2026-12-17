import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase.ts';
import {
  ProfileInputSchema,
  WorkspaceNameSchema,
  type ColorMode,
  type ProfileInput,
  type ThemeId,
} from '../../lib/schemas.ts';

export interface UserProfileDoc {
  ownerId: string;
  displayName: string;
  themeId: ThemeId;
  colorMode: ColorMode;
  dailyGoalMinutes: 15 | 30;
  timezone: string;
  locale: 'en';
  tier: 'free';
  streakFreezes: number;
}

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  name: string;
}

function getSafeDisplayName(user: User): string {
  const raw = user.displayName?.trim() || user.email?.split('@')[0] || 'Student';
  return raw.slice(0, 80);
}

function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone.slice(0, 64) || 'UTC';
  } catch {
    return 'UTC';
  }
}

export async function syncSignedInUser(
  user: User,
  fallbackPrefs: { themeId: ThemeId; colorMode: ColorMode; dailyGoalMinutes: 15 | 30 },
): Promise<{ profile: UserProfileDoc; workspace: WorkspaceDoc }> {
  const uid = user.uid;
  const displayName = getSafeDisplayName(user);
  const email = (user.email ?? 'user@example.com').slice(0, 320);

  // 1. Sync isolated PII document
  const privatePath = `users/${uid}/private/info`;
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  try {
    const existingPrivate = await getDoc(privateRef);
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existingPrivate.data();
      if (prev['email'] !== email || prev['displayName'] !== displayName) {
        await updateDoc(privateRef, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  // 2. Sync or initialize Profile preferences
  const profilePath = `profiles/${uid}`;
  const profileRef = doc(db, 'profiles', uid);
  let profileData: UserProfileDoc;
  try {
    const existingProfile = await getDoc(profileRef);
    if (!existingProfile.exists()) {
      const initialProfile: UserProfileDoc = {
        ownerId: uid,
        displayName,
        themeId: fallbackPrefs.themeId,
        colorMode: fallbackPrefs.colorMode,
        dailyGoalMinutes: fallbackPrefs.dailyGoalMinutes,
        timezone: getLocalTimezone(),
        locale: 'en',
        tier: 'free',
        streakFreezes: 0,
      };
      await setDoc(profileRef, {
        ...initialProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profileData = initialProfile;
    } else {
      const data = existingProfile.data();
      profileData = {
        ownerId: String(data['ownerId'] ?? uid),
        displayName: String(data['displayName'] ?? displayName),
        themeId: (data['themeId'] as ThemeId) ?? fallbackPrefs.themeId,
        colorMode: (data['colorMode'] as ColorMode) ?? fallbackPrefs.colorMode,
        dailyGoalMinutes: data['dailyGoalMinutes'] === 30 ? 30 : 15,
        timezone: String(data['timezone'] ?? getLocalTimezone()),
        locale: 'en',
        tier: 'free',
        streakFreezes: typeof data['streakFreezes'] === 'number' ? data['streakFreezes'] : 0,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  // 3. Load or create default Workspace
  const workspacesPath = 'workspaces';
  let workspaceData: WorkspaceDoc;
  try {
    const wsQuery = query(
      collection(db, workspacesPath),
      where('ownerId', '==', uid),
      limit(10),
    );
    const snapshot = await getDocs(wsQuery);
    if (snapshot.empty) {
      const defaultId = `desk_${uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}`;
      const wsRef = doc(db, workspacesPath, defaultId);
      await setDoc(wsRef, {
        ownerId: uid,
        name: 'My Study Desk',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      workspaceData = { id: defaultId, ownerId: uid, name: 'My Study Desk' };
    } else {
      const firstDoc = snapshot.docs[0];
      const d = firstDoc.data();
      workspaceData = {
        id: firstDoc.id,
        ownerId: String(d['ownerId'] ?? uid),
        name: String(d['name'] ?? 'My Study Desk'),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, workspacesPath);
  }

  return { profile: profileData, workspace: workspaceData };
}

export async function updateProfilePreferences(uid: string, input: ProfileInput): Promise<void> {
  const parsed = ProfileInputSchema.parse(input);
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: parsed.displayName,
      themeId: parsed.themeId,
      colorMode: parsed.colorMode,
      dailyGoalMinutes: parsed.dailyGoalMinutes,
      timezone: parsed.timezone,
      locale: parsed.locale,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameWorkspaceDoc(workspaceId: string, nextName: string): Promise<string> {
  const validName = WorkspaceNameSchema.parse(nextName);
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      name: validName,
      updatedAt: serverTimestamp(),
    });
    return validName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
