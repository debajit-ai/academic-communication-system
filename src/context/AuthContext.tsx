import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { MOCK_AUTH_USERS } from '../data/mockData';
import { warmRealtimeHealth } from '../services/realtimeClient';
import { AuthState, AuthUser } from '../types/acs';

const AUTH_STORAGE_KEY = 'acs_auth_state_v1';
const TAB_AUTH_STORAGE_KEY = 'acs_tab_auth_state_v1';

const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  user: null,
};

function refreshMockUser(user: AuthUser): AuthUser {
  const matched =
    MOCK_AUTH_USERS.find((u) => u.id === user.id) ??
    MOCK_AUTH_USERS.find((u) => u.role === user.role) ??
    MOCK_AUTH_USERS[0];
  return user.email ? { ...matched, email: user.email } : matched;
}

function loadAuthState(): AuthState {
  try {
    const tabRaw = window.sessionStorage.getItem(TAB_AUTH_STORAGE_KEY);
    if (tabRaw) {
      const parsedTab = JSON.parse(tabRaw) as Partial<AuthState>;
      if (parsedTab && parsedTab.isAuthenticated && parsedTab.user) {
        return { isAuthenticated: true, user: refreshMockUser(parsedTab.user) };
      }
      if (parsedTab && parsedTab.isAuthenticated === false) {
        return DEFAULT_AUTH_STATE;
      }
    }

    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTH_STATE;
    const parsed = JSON.parse(raw) as Partial<AuthState>;
    if (parsed && parsed.isAuthenticated && parsed.user) {
      return { isAuthenticated: true, user: refreshMockUser(parsed.user) };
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
      const serialized = JSON.stringify(auth);
      window.sessionStorage.setItem(TAB_AUTH_STORAGE_KEY, serialized);
      window.localStorage.setItem(AUTH_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }, [auth]);

  const login = (user: AuthUser) => {
    setAuth({ isAuthenticated: true, user });
    void warmRealtimeHealth();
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
