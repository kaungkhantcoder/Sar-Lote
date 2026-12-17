import { onAuthStateChanged, type User } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth, logOut, signInWithGoogle, testFirestoreConnection } from '../../lib/firebase.ts';
import type { ColorMode, ThemeId } from '../../lib/schemas.ts';
import { useDesignSystemStore } from '../design-system/index.ts';
import {
  renameWorkspaceDoc,
  syncSignedInUser,
  updateProfilePreferences,
  type UserProfileDoc,
  type WorkspaceDoc,
} from './profileService.ts';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfileDoc | null;
  workspace: WorkspaceDoc | null;
  isSigningIn: boolean;
  isSyncing: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  persistPreferences: (next: {
    themeId?: ThemeId;
    colorMode?: ColorMode;
    dailyGoalMinutes?: 15 | 30;
  }) => Promise<void>;
  renameWorkspace: (name: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const pushToast = useDesignSystemStore((state) => state.pushToast);
  const hydratePreferences = useDesignSystemStore((state) => state.hydratePreferences);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setWorkspace(null);
        setAuthReady(true);
        return;
      }

      setIsSyncing(true);
      try {
        const store = useDesignSystemStore.getState();
        const synced = await syncSignedInUser(nextUser, {
          themeId: store.themeId,
          colorMode: store.colorMode,
          dailyGoalMinutes: store.dailyGoalMinutes,
        });
        setProfile(synced.profile);
        setWorkspace(synced.workspace);
        hydratePreferences({
          themeId: synced.profile.themeId,
          colorMode: synced.profile.colorMode,
          dailyGoalMinutes: synced.profile.dailyGoalMinutes,
          timezone: synced.profile.timezone,
        });
      } catch (error) {
        console.error('Failed to sync profile:', error);
        pushToast({
          tone: 'error',
          title: 'Could not load cloud profile',
          description: 'Using local workspace preferences for now.',
        });
      } finally {
        setIsSyncing(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [hydratePreferences, pushToast]);

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
      pushToast({
        tone: 'success',
        title: 'Signed in to Sar Lote',
        description: 'Your theme preferences and study desk are synced.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in did not complete.';
      if (!message.includes('popup-closed-by-user')) {
        pushToast({
          tone: 'error',
          title: 'Sign-in paused',
          description: 'Please allow the Google sign-in popup and try again.',
        });
      }
    } finally {
      setIsSigningIn(false);
    }
  }, [pushToast]);

  const signOut = useCallback(async () => {
    await logOut();
    pushToast({
      tone: 'gentle',
      title: 'Signed out cleanly',
      description: 'Local theme preview remains active.',
    });
  }, [pushToast]);

  const persistPreferences = useCallback(
    async (next: { themeId?: ThemeId; colorMode?: ColorMode; dailyGoalMinutes?: 15 | 30 }) => {
      const store = useDesignSystemStore.getState();
      const targetTheme = next.themeId ?? store.themeId;
      const targetMode = next.colorMode ?? store.colorMode;
      const targetGoal = next.dailyGoalMinutes ?? store.dailyGoalMinutes;

      if (!user || !profile) return;

      try {
        await updateProfilePreferences(user.uid, {
          displayName: profile.displayName,
          themeId: targetTheme,
          colorMode: targetMode,
          dailyGoalMinutes: targetGoal,
          timezone: profile.timezone,
          locale: 'en',
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                themeId: targetTheme,
                colorMode: targetMode,
                dailyGoalMinutes: targetGoal,
              }
            : prev,
        );
      } catch (error) {
        console.error('Failed to persist profile preferences:', error);
        pushToast({
          tone: 'error',
          title: 'Preference save failed',
          description: 'Your change is active locally, but cloud sync failed.',
        });
      }
    },
    [profile, pushToast, user],
  );

  const renameWorkspace = useCallback(
    async (name: string) => {
      if (!workspace) return;
      const savedName = await renameWorkspaceDoc(workspace.id, name);
      setWorkspace((prev) => (prev ? { ...prev, name: savedName } : prev));
      pushToast({
        tone: 'success',
        title: 'Workspace renamed',
        description: `Active desk is now "${savedName}".`,
      });
    },
    [pushToast, workspace],
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        workspace,
        isSigningIn,
        isSyncing,
        signIn,
        signOut,
        persistPreferences,
        renameWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
