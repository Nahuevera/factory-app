import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, useSegments } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { GATEWAY_URL } from '../api/client';
import { registerBackgroundFetch, unregisterBackgroundFetch } from '../tasks/Backgroundfetch';
import { User } from '../types';

// ─── Estrategia de sesión igual a Instagram/Facebook ─────────
// accessToken: dura horas/días según el backend
// refreshToken: dura 7 días, se renueva automáticamente
// → mientras uses la app al menos 1 vez cada 7 días, nunca se cierra
// → igual que Instagram, TikTok, etc.

const KEYS = {
  token:      'factory_token',
  refresh:    'factory_refresh_token',
  user:       'factory_user',
  tokenExp:   'factory_token_exp',       // cuándo vence el accessToken
  refreshExp: 'factory_refresh_exp',     // cuándo vence el refreshToken
  apiUrl:     'factory_api_url',
  lastNotif:  'factory_last_notif_count',
};

interface LoginResult { success: boolean; error?: string; }

interface AuthContextValue {
  user:            User | null;
  token:           string | null;
  loading:         boolean;
  isAuthenticated: boolean;
  login:           (email: string, password: string) => Promise<LoginResult>;
  logout:          () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

// ─── Renovar accessToken con el refreshToken ──────────────────
async function refreshAccessToken(): Promise<string | null> {
  try {
    const refreshToken = await SecureStore.getItemAsync(KEYS.refresh);
    const apiUrl       = await SecureStore.getItemAsync(KEYS.apiUrl) ?? GATEWAY_URL;
    if (!refreshToken) return null;

    const res = await fetch(`${apiUrl}/api/auth/refresh`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ refreshToken }),
    });

    if (!res.ok) return null;

    const data        = await res.json();
    const payload     = data.data ?? data;
    const newAccess   = payload.accessToken ?? payload.access_token ?? payload.token;
    const newRefresh  = payload.refreshToken ?? refreshToken; // algunos backends devuelven uno nuevo

    if (!newAccess) return null;

    // Guardar los tokens renovados
    const accessExp  = Date.now() + 23 * 60 * 60 * 1000; // asumir 23hs de vida
    const refreshExp = Date.now() + 6 * 24 * 60 * 60 * 1000; // 6 días desde ahora

    await Promise.all([
      SecureStore.setItemAsync(KEYS.token,      newAccess),
      SecureStore.setItemAsync(KEYS.refresh,    newRefresh),
      SecureStore.setItemAsync(KEYS.tokenExp,   String(accessExp)),
      SecureStore.setItemAsync(KEYS.refreshExp, String(refreshExp)),
    ]);

    console.log('[Auth] Token renovado ✓');
    return newAccess;
  } catch (e) {
    console.warn('[Auth] Refresh falló:', e);
    return null;
  }
}

// ─── Chequear si el accessToken está por vencer (< 1 hora) ───
function tokenNeedsRefresh(expStr: string | null): boolean {
  if (!expStr) return true;
  const exp = parseInt(expStr, 10);
  return Date.now() > exp - 60 * 60 * 1000; // renovar si queda < 1 hora
}

// ─── Chequear si el refreshToken sigue válido ─────────────────
function refreshTokenValid(expStr: string | null): boolean {
  if (!expStr) return false;
  return Date.now() < parseInt(expStr, 10);
}

function useProtectedRoute(user: User | null, loading: boolean) {
  const segments = useSegments();
  const router   = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!user && segments[0] !== '(auth)') router.replace('/(auth)/login');
  }, [user, segments, loading]);
}

const clearStorage = async () => {
  await Promise.all(
    Object.values(KEYS).map(k => SecureStore.deleteItemAsync(k).catch(() => {}))
  );
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user,    setUser]    = useState<User | null>(null);
  const [token,   setToken]   = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useProtectedRoute(user, loading);

  // ── Restaurar sesión al arrancar ──────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser, tokenExp, refreshExp] = await Promise.all([
          SecureStore.getItemAsync(KEYS.token),
          SecureStore.getItemAsync(KEYS.user),
          SecureStore.getItemAsync(KEYS.tokenExp),
          SecureStore.getItemAsync(KEYS.refreshExp),
        ]);

        if (!storedUser) { setLoading(false); return; }

        const parsedUser = JSON.parse(storedUser) as User;

        if (storedToken && !tokenNeedsRefresh(tokenExp)) {
          // ✅ Token vigente — restaurar directo
          setToken(storedToken);
          setUser(parsedUser);
          registerBackgroundFetch().catch(() => {});

        } else if (refreshTokenValid(refreshExp)) {
          // ♻️ Token vencido pero refresh válido — renovar silenciosamente
          console.log('[Auth] Renovando token en background...');
          const newToken = await refreshAccessToken();
          if (newToken) {
            setToken(newToken);
            setUser(parsedUser);
            registerBackgroundFetch().catch(() => {});
          } else {
            // Refresh falló → limpiar
            await clearStorage();
          }
        } else {
          // ❌ Todo vencido → login manual
          await clearStorage();
        }
      } catch (_) {
        await clearStorage();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Auto-renovar token cada hora mientras la app está abierta
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      const tokenExp = await SecureStore.getItemAsync(KEYS.tokenExp);
      if (tokenNeedsRefresh(tokenExp)) {
        const newToken = await refreshAccessToken();
        if (newToken) {
          setToken(newToken);
        } else {
          // No se pudo renovar → logout
          await clearStorage();
          setUser(null);
          setToken(null);
        }
      }
    }, 30 * 60 * 1000); // chequear cada 30 minutos
    return () => clearInterval(interval);
  }, [user?.id]);

  const login = async (email: string, password: string): Promise<LoginResult> => {
    try {
      const res = await fetch(`${GATEWAY_URL}/api/auth/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password }),
      });
      const response = await res.json();

      const payload     = response?.data ?? response;
      const userData    = payload?.user;
      const accessToken = payload?.accessToken;
      const refreshToken= payload?.refreshToken;

      if (!res.ok)         return { success: false, error: response?.message ?? 'Error al iniciar sesión' };
      if (!userData)       return { success: false, error: 'Respuesta inesperada del servidor' };
      if (!accessToken)    return { success: false, error: 'No se recibió token de acceso' };
      if (userData.role !== 'FACTORY' && userData.role !== 'ADMIN') {
        return { success: false, error: 'Esta app es solo para el equipo de fábrica' };
      }

      const accessExp  = Date.now() + 23 * 60 * 60 * 1000;
      const refreshExp = Date.now() + 6 * 24 * 60 * 60 * 1000;

      await Promise.all([
        SecureStore.setItemAsync(KEYS.token,      accessToken),
        SecureStore.setItemAsync(KEYS.refresh,    refreshToken ?? ''),
        SecureStore.setItemAsync(KEYS.user,       JSON.stringify(userData)),
        SecureStore.setItemAsync(KEYS.tokenExp,   String(accessExp)),
        SecureStore.setItemAsync(KEYS.refreshExp, String(refreshExp)),
        SecureStore.setItemAsync(KEYS.apiUrl,     GATEWAY_URL),
        SecureStore.setItemAsync(KEYS.lastNotif,  '0'),
      ]);

      setToken(accessToken);
      setUser(userData);
      registerBackgroundFetch().catch(() => {});

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message ?? 'Error de conexión' };
    }
  };

  const logout = async () => {
    // Invalidar refresh token en el servidor
    try {
      const refreshToken = await SecureStore.getItemAsync(KEYS.refresh);
      const storedToken  = await SecureStore.getItemAsync(KEYS.token);
      if (refreshToken && storedToken) {
        await fetch(`${GATEWAY_URL}/api/auth/logout`, {
          method:  'POST',
          headers: {
            'Content-Type':  'application/json',
            'Authorization': `Bearer ${storedToken}`,
          },
          body: JSON.stringify({ refreshToken }),
        }).catch(() => {});
      }
    } catch (_) {}

    await unregisterBackgroundFetch().catch(() => {});
    await clearStorage();
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};