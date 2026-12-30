import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import Constants from 'expo-constants';
import { notificationService } from '../api/services';
import { AppNotification } from '../types';
import { useAuth } from './Authcontext';

// ─── Solo usar expo-notifications en dev build ────────────────
const isExpoGo = Constants.appOwnership === 'expo';
const Notifs = isExpoGo ? null : require('expo-notifications');

if (!isExpoGo && Notifs) {
  Notifs.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert:  true,
      shouldPlaySound:  true,
      shouldSetBadge:   true,
      shouldShowBanner: true,
      shouldShowList:   true,
    }),
  });
}

async function setupAndroidChannel() {
  if (isExpoGo || !Notifs || Platform.OS !== 'android') return;
  await Notifs.setNotificationChannelAsync('factory-alerts', {
    name:             'Alertas de Fábrica',
    importance:       Notifs.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 150, 250],
    lightColor:       '#F97316',
    sound:            'default',
    enableVibrate:    true,
    showBadge:        true,
  });
}

async function requestPermissions(): Promise<boolean> {
  if (isExpoGo || !Notifs) return true;
  const { status: existing } = await Notifs.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifs.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return status === 'granted';
}

async function fireNotification(title: string, body: string, count: number) {
  if (isExpoGo || !Notifs) return;
  await Notifs.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound:  'default',
      badge:  count,
      data:   { screen: 'notifications' },
      ...(Platform.OS === 'android' && { channelId: 'factory-alerts' }),
    },
    trigger: null,
  });
}

interface NotificationContextType {
  notifications:  AppNotification[];
  unreadCount:    number;
  loading:        boolean;
  markAsRead:     (id: string) => Promise<void>;
  markAllAsRead:  () => Promise<void>;
  reload:         () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const [loading,       setLoading]       = useState(false);
  const prevUnreadRef = useRef(0);
  const pollingRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef   = useRef<AppStateStatus>('active');
  const userRoleRef   = useRef<string | null>(null);
  const permGranted   = useRef(false);

  useEffect(() => { userRoleRef.current = user?.role ?? null; }, [user]);

  useEffect(() => {
    (async () => {
      await setupAndroidChannel();
      permGranted.current = await requestPermissions();
      console.log('[Notifications] Permission granted:', permGranted.current);
    })();
  }, []);

  const load = useCallback(async (silent = false) => {
    const role = userRoleRef.current;
    if (!role) return;
    if (!silent) setLoading(true);
    try {
      const data   = await notificationService.getByRole(role);
      const notifs = data.notifications ?? [];
      const unread = data.unread_count  ?? 0;

      if (unread > prevUnreadRef.current && prevUnreadRef.current !== 0 && permGranted.current) {
        const newCount = unread - prevUnreadRef.current;
        const newest   = notifs.filter((n: AppNotification) => !n.read_at).slice(0, newCount);
        for (const n of newest) {
          await fireNotification(n.title ?? '🏭 MichiMix Fábrica', n.message ?? '', unread);
        }
      }

      prevUnreadRef.current = unread;
      setNotifications(notifs);
      setUnreadCount(unread);

      if (permGranted.current && !isExpoGo && Notifs) {
        await Notifs.setBadgeCountAsync(unread).catch(() => {});
      }
    } catch (e) {
      if (!silent) console.warn('[Notifications] load error:', e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      if (pollingRef.current) clearInterval(pollingRef.current);
      setNotifications([]);
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      if (!isExpoGo && Notifs) Notifs.setBadgeCountAsync(0).catch(() => {});
      return;
    }

    const t = setTimeout(() => {
      load();
      pollingRef.current = setInterval(() => load(true), 120_000);
    }, 200);

    const sub = AppState.addEventListener('change', next => {
      if (appStateRef.current.match(/inactive|background/) && next === 'active') {
        load(true);
      }
      appStateRef.current = next;
    });

    return () => {
      clearTimeout(t);
      if (pollingRef.current) clearInterval(pollingRef.current);
      sub.remove();
    };
  }, [user?.id]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
      setUnreadCount(prev => {
        const next = Math.max(0, prev - 1);
        if (!isExpoGo && Notifs) Notifs.setBadgeCountAsync(next).catch(() => {});
        return next;
      });
      prevUnreadRef.current = Math.max(0, prevUnreadRef.current - 1);
    } catch (e) {
      console.warn('[Notifications] markAsRead error:', e);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const role = userRoleRef.current;
    if (!role) return;
    try {
      await notificationService.markAllAsRead(role);
      setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      if (!isExpoGo && Notifs) Notifs.setBadgeCountAsync(0).catch(() => {});
    } catch (e) {
      console.warn('[Notifications] markAllAsRead error:', e);
    }
  }, []);

  return (
    <NotificationContext.Provider value={{
      notifications, unreadCount, loading,
      markAsRead, markAllAsRead,
      reload: () => load(),
    }}>
      {children}
    </NotificationContext.Provider>
  );
}