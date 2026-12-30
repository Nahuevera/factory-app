import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const isExpoGo = Constants.appOwnership === 'expo';

export const BACKGROUND_FETCH_TASK = 'michimix-factory-bg-fetch';

TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
  try {
    const token   = await SecureStore.getItemAsync('factory_token');
    const userStr = await SecureStore.getItemAsync('factory_user');
    if (!token || !userStr) return BackgroundFetch.BackgroundFetchResult.NoData;

    const user = JSON.parse(userStr);
    const role = user?.role;
    if (!role) return BackgroundFetch.BackgroundFetchResult.NoData;

    const timestamp = await SecureStore.getItemAsync('factory_session_timestamp');
    if (timestamp) {
      const elapsed = Date.now() - parseInt(timestamp, 10);
      if (elapsed > 12 * 60 * 60 * 1000) return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const apiUrl  = await SecureStore.getItemAsync('factory_api_url') ?? 'http://localhost:3000';
    const lastStr = await SecureStore.getItemAsync('factory_last_notif_count') ?? '0';
    const prev    = parseInt(lastStr, 10);

    const res = await fetch(
      `${apiUrl}/api/notifications/role/${role}?limit=50&_t=${Date.now()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return BackgroundFetch.BackgroundFetchResult.Failed;

    const data   = await res.json();
    const notifs = data.notifications ?? [];
    const unread = data.unread_count  ?? 0;

    if (unread > prev && !isExpoGo) {
      const Notifications = require('expo-notifications');
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('factory-alerts', {
          name:             'Alertas de Fábrica',
          importance:       Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 150, 250],
          lightColor:       '#F97316',
          sound:            'default',
          enableVibrate:    true,
          showBadge:        true,
        });
      }
      const newOnes = notifs.filter((n: any) => !n.read_at).slice(0, unread - prev);
      for (const n of newOnes) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: n.title ?? '🏭 MichiMix Fábrica',
            body:  n.message ?? '',
            sound: 'default',
            badge: unread,
            data:  { id: n.id },
            ...(Platform.OS === 'android' && { channelId: 'factory-alerts' }),
          },
          trigger: null,
        });
      }
      await Notifications.setBadgeCountAsync(unread).catch(() => {});
      await SecureStore.setItemAsync('factory_last_notif_count', String(unread));
      return BackgroundFetch.BackgroundFetchResult.NewData;
    }

    await SecureStore.setItemAsync('factory_last_notif_count', String(unread));
    return BackgroundFetch.BackgroundFetchResult.NoData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerBackgroundFetch() {
  if (isExpoGo) return false;
  try {
    const status = await BackgroundFetch.getStatusAsync();
    if (
      status === BackgroundFetch.BackgroundFetchStatus.Restricted ||
      status === BackgroundFetch.BackgroundFetchStatus.Denied
    ) return false;

    const already = await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK);
    if (already) return true;

    await BackgroundFetch.registerTaskAsync(BACKGROUND_FETCH_TASK, {
      minimumInterval: 15 * 60,
      stopOnTerminate: false,
      startOnBoot:     true,
    });
    console.log('[BG Fetch] Registered ✓');
    return true;
  } catch (e) {
    console.error('[BG Fetch] Error:', e);
    return false;
  }
}

export async function unregisterBackgroundFetch() {
  if (isExpoGo) return;
  const already = await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK);
  if (already) await BackgroundFetch.unregisterTaskAsync(BACKGROUND_FETCH_TASK);
}