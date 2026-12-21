import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '@/src/lib/firebase';
import { APP_INFO, DEFAULT_GENERIC_CATEGORIES } from '@/src/lib/constants';
import { fetchAppConfig, fetchCategories } from '@/src/lib/data';
import type {
  AppConfig,
  Category,
  UserProfile,
  UserRoleDoc,
  UserRoleName,
} from '@/src/types/domain';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  roleDoc: UserRoleDoc | null;
  effectiveRole: UserRoleName;
  isAdmin: boolean;
  isGrievanceOfficer: boolean;
  isDepartmentManager: boolean;
  isStaffOrAssignee: boolean;
  authReady: boolean;
  roleReady: boolean;
  unreadNotifications: number;
  appConfig: AppConfig | null;
  categories: Category[];
  refreshConfigAndCategories: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address. Try signing in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 8 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Use Google sign-in or enable Email/Password under Authentication → Sign-in method.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by the browser. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    case 'auth/network-request-failed':
      return 'Network error during authentication. Check your connection and retry.';
    default:
      return 'Authentication failed. Please check your credentials and try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roleDoc, setRoleDoc] = useState<UserRoleDoc | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [roleReady, setRoleReady] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [categories, setCategories] = useState<Category[]>(
    DEFAULT_GENERIC_CATEGORIES.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      active: true,
      sortOrder: c.sortOrder,
    })),
  );

  const ensureUserProfile = useCallback(async (firebaseUser: User, explicitName?: string) => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);
    const resolvedName = (
      explicitName ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Campus Member'
    ).slice(0, 120);
    const resolvedEmail = (firebaseUser.email || '').slice(0, 254);

    if (!snap.exists()) {
      await setDoc(userRef, {
        displayName: resolvedName,
        email: resolvedEmail,
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setProfile({
        uid: firebaseUser.uid,
        displayName: resolvedName,
        email: resolvedEmail,
        accountStatus: 'active',
      });
    } else {
      setProfile({ uid: snap.id, ...snap.data() } as UserProfile);
    }
  }, []);

  const refreshConfigAndCategories = useCallback(async () => {
    if (!auth.currentUser) return;
    const [cfg, cats] = await Promise.all([fetchAppConfig(), fetchCategories()]);
    if (cfg) {
      setAppConfig(cfg);
    }
    if (cats.length > 0) {
      setCategories(cats);
    } else {
      setCategories(
        DEFAULT_GENERIC_CATEGORIES.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          active: true,
          sortOrder: c.sortOrder,
        })),
      );
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setRoleDoc(null);
        setRoleReady(true);
        setUnreadNotifications(0);
        setAppConfig({
          prototypeNoticeEnabled: true,
          prototypeNoticeText: APP_INFO.defaultPrototypeNotice,
        });
        setAuthReady(true);
        return;
      }

      setRoleReady(false);
      try {
        await ensureUserProfile(firebaseUser);
        await refreshConfigAndCategories();
      } catch (err) {
        console.error('Profile bootstrap warning:', err instanceof Error ? err.message : 'unknown');
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [ensureUserProfile, refreshConfigAndCategories]);

  // Subscribe to protected userRoles/{uid} (read-only for owner)
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    const roleRef = doc(db, 'userRoles', uid);
    const unsub = onSnapshot(
      roleRef,
      (snap) => {
        if (snap.exists()) {
          setRoleDoc({ uid: snap.id, ...snap.data() } as UserRoleDoc);
        } else {
          setRoleDoc(null);
        }
        setRoleReady(true);
      },
      () => {
        setRoleDoc(null);
        setRoleReady(true);
      },
    );
    return unsub;
  }, [user]);

  // Live unread notification badge count
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      where('read', '==', false),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUnreadNotifications(snap.size);
      },
      () => {
        setUnreadNotifications(0);
      },
    );
    return unsub;
  }, [user]);

  const isVerifiedOwnerAdmin = useMemo(() => {
    return Boolean(
      user &&
        user.emailVerified &&
        user.email?.toLowerCase() === 'greeshmareddy3016@gmail.com',
    );
  }, [user]);

  const effectiveRole: UserRoleName = useMemo(() => {
    if (isVerifiedOwnerAdmin) {
      return 'admin';
    }
    if (roleDoc && roleDoc.approved) {
      return roleDoc.role;
    }
    return 'student';
  }, [isVerifiedOwnerAdmin, roleDoc]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  }, []);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await ensureUserProfile(cred.user, displayName.trim());
        await sendEmailVerification(cred.user).catch(() => {
          // Do not block registration if verification email dispatch is throttled
        });
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },
    [ensureUserProfile],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const updateDisplayName = useCallback(async (name: string) => {
    if (!auth.currentUser) return;
    const trimmed = name.trim().slice(0, 120);
    await updateProfile(auth.currentUser, { displayName: trimmed });
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      displayName: trimmed,
      updatedAt: serverTimestamp(),
    });
    setProfile((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      roleDoc,
      effectiveRole,
      isAdmin: effectiveRole === 'admin',
      isGrievanceOfficer: effectiveRole === 'grievance_officer',
      isDepartmentManager: effectiveRole === 'department_manager',
      isStaffOrAssignee:
        effectiveRole === 'staff' ||
        effectiveRole === 'department_manager' ||
        effectiveRole === 'admin',
      authReady,
      roleReady,
      unreadNotifications,
      appConfig,
      categories,
      refreshConfigAndCategories,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerification,
      updateDisplayName,
      logout,
    }),
    [
      user,
      profile,
      roleDoc,
      effectiveRole,
      authReady,
      roleReady,
      unreadNotifications,
      appConfig,
      categories,
      refreshConfigAndCategories,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerification,
      updateDisplayName,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
