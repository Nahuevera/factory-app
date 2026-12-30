import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

function resolveApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'android') return 'http://10.0.2.2:3000';
  return 'http://localhost:3000';
}

export const GATEWAY_URL = resolveApiUrl();
console.log('[Factory API] Gateway:', GATEWAY_URL);

// ─── Renovar token silenciosamente ante un 401 ────────────────
async function tryRefreshAndRetry(path: string, options: RequestInit, headers: Record<string, string>): Promise<Response | null> {
  try {
    const refreshToken = await SecureStore.getItemAsync('factory_refresh_token');
    if (!refreshToken) return null;

    const refreshRes = await fetch(`${GATEWAY_URL}/api/auth/refresh`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ refreshToken }),
    });
    if (!refreshRes.ok) return null;

    const data      = await refreshRes.json();
    const payload   = data.data ?? data;
    const newToken  = payload.accessToken ?? payload.token;
    const newRefresh= payload.refreshToken ?? refreshToken;

    if (!newToken) return null;

    const accessExp  = Date.now() + 23 * 60 * 60 * 1000;
    const refreshExp = Date.now() + 6 * 24 * 60 * 60 * 1000;

    await Promise.all([
      SecureStore.setItemAsync('factory_token',      newToken),
      SecureStore.setItemAsync('factory_refresh_token', newRefresh),
      SecureStore.setItemAsync('factory_token_exp',  String(accessExp)),
      SecureStore.setItemAsync('factory_refresh_exp',String(refreshExp)),
    ]);

    // Reintentar con el nuevo token
    headers['Authorization'] = `Bearer ${newToken}`;
    return fetch(`${GATEWAY_URL}${path}`, { ...options, headers });
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let token: string | null = null;
  try { token = await SecureStore.getItemAsync('factory_token'); } catch (_) {}

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const isGet     = !options.method || options.method === 'GET';
  const sep       = path.includes('?') ? '&' : '?';
  const finalPath = isGet ? `${path}${sep}_t=${Date.now()}` : path;

  let response: Response;
  try {
    response = await fetch(`${GATEWAY_URL}${finalPath}`, { ...options, headers });
  } catch (err: any) {
    console.error('[Factory API] Network error:', err?.message, '→', GATEWAY_URL);
    throw { response: { status: 0, data: { error: 'Sin conexión con el servidor.' } } };
  }

  // 401 → intentar renovar token automáticamente
  if (response.status === 401) {
    const retried = await tryRefreshAndRetry(finalPath, options, headers);
    if (retried && retried.ok) {
      const data = await retried.json();
      return data as T;
    }
    // No se pudo renovar → limpiar sesión
    await Promise.all([
      SecureStore.deleteItemAsync('factory_token').catch(() => {}),
      SecureStore.deleteItemAsync('factory_refresh_token').catch(() => {}),
      SecureStore.deleteItemAsync('factory_user').catch(() => {}),
    ]);
    throw { response: { status: 401, data: { error: 'Sesión expirada' } } };
  }

  const data = await response.json();
  if (!response.ok) throw { response: { status: response.status, data } };
  return data as T;
}

export const api = {
  get:    <T>(path: string)                 => request<T>(path, { method: 'GET' }),
  post:   <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST',   body: body ? JSON.stringify(body) : undefined }),
  put:    <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT',    body: body ? JSON.stringify(body) : undefined }),
  patch:  <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH',  body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string)                 => request<T>(path, { method: 'DELETE' }),
};

export default api;