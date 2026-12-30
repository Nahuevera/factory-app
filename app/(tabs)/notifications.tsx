import { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotifications } from '@/src/context/Notificationcontext';
import { useTheme } from '@/src/context/Themecontext';
import { AppNotification } from '@/src/types';

const TYPE_CFG: Record<string, { emoji: string; color: string; bgKey: string }> = {
  ORDER_APPROVED:   { emoji: '✅', color: '#34D399', bgKey: 'greenBg' },
  ORDER_CREATED:    { emoji: '📋', color: '#60A5FA', bgKey: 'blueBg'  },
  PRODUCTION_READY: { emoji: '🏭', color: '#F97316', bgKey: 'orangeBg'},
  LOW_RAW_MATERIAL: { emoji: '⚠️', color: '#F59E0B', bgKey: 'amberBg' },
  STOCK_ALERT:      { emoji: '🚫', color: '#EF4444', bgKey: 'redBg'   },
  default:          { emoji: '🔔', color: '#94A3B8', bgKey: 'card'    },
};

function timeAgo(iso: string) {
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins < 1)   return 'Ahora';
  if (mins < 60)  return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  if (days === 1) return 'Ayer';
  return `${days}d`;
}

function NotifCard({ notif, onPress, C }: { notif: AppNotification; onPress: () => void; C: any }) {
  const cfg      = TYPE_CFG[notif.type] ?? TYPE_CFG.default;
  const isUnread = !notif.read_at;

  return (
    <TouchableOpacity
      style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 14, gap: 12, backgroundColor: isUnread ? C.orange + '08' : 'transparent' }}
      onPress={onPress} activeOpacity={0.75}
    >
      {isUnread && (
        <View style={{ position: 'absolute', left: 6, top: 20, width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />
      )}
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: (C as any)[cfg.bgKey], justifyContent: 'center', alignItems: 'center', flexShrink: 0 }}>
        <Text style={{ fontSize: 22 }}>{cfg.emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
          <Text style={{ flex: 1, fontSize: 14, fontWeight: isUnread ? '800' : '600', color: isUnread ? C.text : C.textSub, paddingRight: 8 }} numberOfLines={1}>
            {notif.title}
          </Text>
          <Text style={{ fontSize: 11, color: C.textMuted, flexShrink: 0 }}>{timeAgo(notif.created_at)}</Text>
        </View>
        {notif.message ? (
          <Text style={{ fontSize: 13, color: C.textMuted, lineHeight: 18, marginBottom: 6 }} numberOfLines={2}>{notif.message}</Text>
        ) : null}
        <View style={{ alignSelf: 'flex-start', backgroundColor: (C as any)[cfg.bgKey], paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
          <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: cfg.color }}>{notif.type.replace(/_/g, ' ')}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function NotificationsScreen() {
  const { colors: C } = useTheme();
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, reload } = useNotifications();
  const [refreshing, setRefreshing] = useState(false);

  // Sin useFocusEffect — el polling del contexto ya mantiene los datos frescos
  // Solo se recarga con pull-to-refresh manual

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14 }}>
        <View>
          <Text style={{ fontSize: 26, fontWeight: '900', color: C.text }}>Alertas 🔔</Text>
          {unreadCount > 0 && <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>{unreadCount} sin leer</Text>}
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity
            style={{ backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: C.border }}
            onPress={markAllAsRead}
          >
            <Text style={{ color: C.orange, fontSize: 12, fontWeight: '700' }}>Marcar todas leídas</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Banner unread */}
      {unreadCount > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.orange + '15', paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.orange + '30' }}>
          <View style={{ backgroundColor: C.orange, borderRadius: 12, minWidth: 24, height: 24, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 }}>
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>{unreadCount}</Text>
          </View>
          <Text style={{ color: C.orange, fontSize: 13, fontWeight: '700' }}>mensajes sin leer</Text>
        </View>
      )}

      {loading && notifications.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <NotifCard notif={item} onPress={() => { if (!item.read_at) markAsRead(item.id); }} C={C} />
          )}
          contentContainerStyle={notifications.length === 0
            ? { flex: 1, justifyContent: 'center', alignItems: 'center' }
            : { paddingVertical: 8, paddingBottom: 100 }
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.orange} />}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.border, marginLeft: 74 }} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Text style={{ fontSize: 52 }}>🔕</Text>
              <Text style={{ color: C.textMuted, fontSize: 16, fontWeight: '600' }}>Sin notificaciones</Text>
              <Text style={{ color: C.textMuted, fontSize: 13 }}>Aparecerán acá cuando haya actividad</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}