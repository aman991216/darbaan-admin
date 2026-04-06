import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UserRole = 'admin' | 'resident' | 'security' | 'sc_member' | 'president' | 'user';

interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  setAuthSession: (payload: unknown) => void;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
}

const AUTH_API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const normalizeRole = (role: unknown): UserRole => {
  if (typeof role !== 'string') return 'admin';

  const normalizedRole = role.toLowerCase();
  switch (normalizedRole) {
    case 'resident':
    case 'security':
    case 'sc_member':
    case 'president':
    case 'user':
    case 'admin':
      return normalizedRole;
    default:
      return 'admin';
  }
};

const normalizeUser = (payload: any): User => {
  const source = payload?.user ?? payload?.admin ?? payload?.data?.user ?? payload ?? {};
  const firstName = source.first_name ?? source.firstName ?? payload?.first_name ?? payload?.firstName;
  const lastName = source.last_name ?? source.lastName ?? payload?.last_name ?? payload?.lastName;
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
  const email = source.email ?? payload?.email ?? '';

  return {
    id: String(source.id ?? payload?.id ?? (email || 'admin')),
    email,
    name: source.name ?? (fullName || 'Admin User'),
    role: normalizeRole(source.role ?? payload?.role),
  };
};

const getAccessToken = (payload: any) =>
  payload?.access_token ?? payload?.accessToken ?? payload?.token ?? payload?.data?.access_token ?? null;

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      setAuthSession: (payload) => {
        const accessToken = getAccessToken(payload);
        if (!accessToken) {
          throw new Error('Access token missing in login response.');
        }

        set({
          user: normalizeUser(payload),
          accessToken,
          isAuthenticated: true,
        });
      },
      login: async (credentials) => {
        const response = await fetch(`${AUTH_API_BASE_URL}/auth/admin-login/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: credentials.email,
            password: credentials.password,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.message || 'Login failed');
        }

        useAuthStore.getState().setAuthSession(data);
      },
      logout: async () => {
        const token = useAuthStore.getState().accessToken;

        try {
          if (token) {
            await fetch(`${AUTH_API_BASE_URL}/auth/admin-logout/`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });
          }
        } finally {
          set({ user: null, accessToken: null, isAuthenticated: false });
        }
      },
      refreshAccessToken: async () => {
        // Mock refresh logic
        console.log('Refreshing token...');
        // In a real app, this would call an API
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated, accessToken: state.accessToken }),
    }
  )
);
