import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getStoredToken, getStoredUser, setStoredSession } from '../lib/api';
import {
  isFirebaseConfigured,
  firebaseAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from '../lib/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('findora:unauthorized', onUnauthorized);
    return () => window.removeEventListener('findora:unauthorized', onUnauthorized);
  }, [refreshHealth]);

  useEffect(() => {
    if (isFirebaseConfigured && firebaseAuth) {
      const unsub = onAuthStateChanged(firebaseAuth, async (fbUser) => {
        if (fbUser) {
          const token = await fbUser.getIdToken();
          setStoredSession(token, null);
          try {
            const me = await api.getMe();
            setStoredSession(token, me.user);
            setUser(me.user);
          } catch {
            const fallbackUser = {
              uid: fbUser.uid,
              email: fbUser.email,
              name: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
              role: 'user',
              auth_mode: 'firebase',
            };
            setStoredSession(token, fallbackUser);
            setUser(fallbackUser);
          }
        } else {
          setStoredSession(null, null);
          setUser(null);
        }
        setLoading(false);
      });
      return () => unsub();
    }

    // Dev fallback session validation
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .getMe()
      .then((res) => {
        setUser(res.user);
        setStoredSession(token, res.user);
      })
      .catch(() => {
        setStoredSession(null, null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginDev = async ({ email, name, role = 'user' }) => {
    const res = await api.devLogin({ email, name, role });
    setStoredSession(res.token, res.user);
    setUser(res.user);
    setAuthModalOpen(false);
    return res.user;
  };

  const loginFirebaseEmail = async (email, password, isRegister = false) => {
    if (!firebaseAuth) throw new Error('Firebase Auth is not configured.');
    if (isRegister) {
      await createUserWithEmailAndPassword(firebaseAuth, email, password);
    } else {
      await signInWithEmailAndPassword(firebaseAuth, email, password);
    }
    setAuthModalOpen(false);
  };

  const loginFirebaseGoogle = async () => {
    if (!firebaseAuth) throw new Error('Firebase Auth is not configured.');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(firebaseAuth, provider);
    setAuthModalOpen(false);
  };

  const logout = async () => {
    if (isFirebaseConfigured && firebaseAuth) {
      await signOut(firebaseAuth);
    }
    setStoredSession(null, null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        health,
        loading,
        isFirebaseConfigured,
        authModalOpen,
        setAuthModalOpen,
        loginDev,
        loginFirebaseEmail,
        loginFirebaseGoogle,
        logout,
        refreshHealth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
