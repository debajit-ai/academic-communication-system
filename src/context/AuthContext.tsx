import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { MOCK_AUTH_USERS } from '../data/mockData';
import { AuthState, AuthUser } from '../types/acs';

const AUTH_STORAGE_KEY = 'acs_auth_state_v1';

const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  user: null,
};

function loadAuthState(): AuthState {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTH_STATE;
    const parsed = JSON.parse(raw) as Partial<AuthState>;
    if (parsed && parsed.isAuthenticated && parsed.user) {
      const refreshedUser =
        MOCK_AUTH_USERS.find((u) => u.id === parsed.user?.id) ??
        MOCK_AUTH_USERS.find((u) => u.role === parsed.user?.role) ??
        MOCK_AUTH_USERS[0];
      return { isAuthenticated: true, user: refreshedUser };
    }
    return DEFAULT_AUTH_STATE;
  } catch {
    return DEFAULT_AUTH_STATE;
  }
}

interface AuthContextValue {
  auth: AuthState;
  availableUsers: AuthUser[];
  login: (user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [auth, setAuth] = useState<AuthState>(() => loadAuthState());

  useEffect(() => {
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    } catch {
      // Ignore storage quota errors
    }
  }, [auth]);

  const login = (user: AuthUser) => {
    setAuth({ isAuthenticated: true, user });
  };

  const logout = () => {
    setAuth(DEFAULT_AUTH_STATE);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      auth,
      availableUsers: MOCK_AUTH_USERS,
      login,
      logout,
    }),
    [auth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
