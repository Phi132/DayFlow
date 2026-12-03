import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import { api, AUTH_TOKEN_KEY } from '../services/api';
import { UserPreferences } from '../types';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  preferences?: UserPreferences;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  fetchProfile: () => Promise<void>;
  updateProfile: (payload: {
    name: string;
    preferences: UserPreferences;
  }) => Promise<boolean>;
  logout: () => void;
  clearError: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { error?: string } | undefined)?.error;
    if (serverMsg) return serverMsg;
    if (!err.response) {
      return 'Không thể kết nối tới Backend (cổng 4000). Hãy kiểm tra server đang chạy.';
    }
  }
  return fallback;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: localStorage.getItem(AUTH_TOKEN_KEY),
      isLoading: false,
      error: null,

      clearError: () => set({ error: null }),

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post<{ token: string; user: AuthUser }>(
            '/auth/login',
            { email, password }
          );
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
          set({
            token: data.token,
            user: data.user,
            isLoading: false,
            error: null,
          });
          return true;
        } catch (err) {
          set({
            isLoading: false,
            error: extractErrorMessage(err, 'Đăng nhập thất bại.'),
          });
          return false;
        }
      },

      register: async (name, email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post<{ token: string; user: AuthUser }>(
            '/auth/register',
            { name, email, password }
          );
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
          set({
            token: data.token,
            user: data.user,
            isLoading: false,
            error: null,
          });
          return true;
        } catch (err) {
          set({
            isLoading: false,
            error: extractErrorMessage(err, 'Đăng ký thất bại.'),
          });
          return false;
        }
      },

      fetchProfile: async () => {
        try {
          const { data } = await api.get<{ user: AuthUser }>('/auth/me');
          set({ user: data.user });
        } catch {
          // handled by interceptor
        }
      },

      updateProfile: async (payload) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put<{ user: AuthUser }>(
            '/auth/profile',
            payload
          );
          set({ user: data.user, isLoading: false, error: null });
          return true;
        } catch (err) {
          set({
            isLoading: false,
            error: extractErrorMessage(err, 'Không thể lưu hồ sơ cá nhân.'),
          });
          return false;
        }
      },

      logout: () => {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        set({ user: null, token: null, error: null });
      },
    }),
    {
      name: 'dayflow-auth-v3',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
);
