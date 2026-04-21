import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────

export type UserRole = 'DISPATCHER' | 'CREW_SCHEDULER' | 'OPS_COORDINATOR';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  operator_id: string;
  display_name: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

// ── Hard-coded mock user (VITE_USE_MOCKS=true only) ──────────────────────────

const MOCK_USER: AuthUser = {
  id: 'usr-001',
  email: 'dispatcher@test.com',
  role: 'DISPATCHER',
  operator_id: 'op-001',
  display_name: 'Alex Rivera',
};

// ── Context ───────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const useMocks = import.meta.env.VITE_USE_MOCKS === 'true';

  // When mocks are active, auto-seed the authenticated user
  const [user, setUser] = useState<AuthUser | null>(useMocks ? MOCK_USER : null);

  const login = useCallback(
    async (email: string, password: string) => {
      if (useMocks) {
        // Hit the MSW /auth/token handler
        const res = await fetch('/auth/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) throw new Error('Invalid credentials');
        const data = await res.json();
        setUser(data.user as AuthUser);
      } else {
        // Real OAuth flow goes here in Phase 2
        throw new Error('Real auth not yet implemented');
      }
    },
    [useMocks],
  );

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: user !== null, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
