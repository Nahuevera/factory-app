import { Tabs } from 'expo-router';
import { Text, View, Platform, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/context/Authcontext';
import { useNotifications } from '@/src/context/Notificationcontext';
import { useTheme } from '@/src/context/Themecontext';

function TabIcon({ emoji, focused, badge }: { emoji: string; focused: boolean; badge?: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.4 }}>{emoji}</Text>
      {badge && badge > 0 ? (
        <View style={{
          position: 'absolute', top: -4, right: -10,
          backgroundColor: '#EF4444', borderRadius: 8,
          minWidth: 16, height: 16, paddingHorizontal: 3,
          justifyContent: 'center', alignItems: 'center',
        }}>
          <Text style={{ color: '#fff', fontSize: 9, fontWeight: '900' }}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function LogoutIcon() {
  const { logout } = useAuth();
  return (
    <Text
      onPress={() =>
        Alert.alert('Cerrar sesión', '¿Finalizar Sesión?', [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Salir', style: 'destructive', onPress: logout },
        ])
      }
      style={{ fontSize: 22, opacity: 0.4 }}
    >
      🚪
    </Text>
  );
}

// ─── Fondo del tab bar que sí responde al tema ────────────────
function TabBarBackground() {
  const { colors: C } = useTheme();
  return (
    <View style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: C.tabBar,
      borderTopWidth: 1,
      borderTopColor: C.tabBarBorder,
    }} />
  );
}

export default function TabsLayout() {
  const insets          = useSafeAreaInsets();
  const { unreadCount } = useNotifications();
  const { colors: C }   = useTheme();
  const TAB_HEIGHT = 56;

  return (
    <Tabs
      screenOptions={{
        headerShown:             false,
        tabBarActiveTintColor:   C.orange,
        tabBarInactiveTintColor: C.textMuted,
        tabBarBackground:        () => <TabBarBackground />,
        tabBarStyle: {
          backgroundColor: 'transparent', // el color lo pone TabBarBackground
          borderTopWidth:  0,             // el borde lo pone TabBarBackground
          height:          TAB_HEIGHT + insets.bottom,
          paddingBottom:   insets.bottom > 0 ? insets.bottom : 8,
          paddingTop:      6,
          elevation:       0,
        },
        tabBarLabelStyle: {
          fontSize:     10,
          fontWeight:   '700',
          marginBottom: Platform.OS === 'android' ? 2 : 0,
        },
      }}
    >
      <Tabs.Screen name="production"    options={{ title: 'Producción', tabBarIcon: ({ focused }) => <TabIcon emoji="🏭" focused={focused} /> }} />
      <Tabs.Screen name="orders"        options={{ title: 'Historial',  tabBarIcon: ({ focused }) => <TabIcon emoji="📋" focused={focused} /> }} />
      <Tabs.Screen name="materials"     options={{ title: 'Insumos',    tabBarIcon: ({ focused }) => <TabIcon emoji="📦" focused={focused} /> }} />
      <Tabs.Screen name="reports"       options={{ title: 'Reportes',   tabBarIcon: ({ focused }) => <TabIcon emoji="📋" focused={focused} /> }} />
      <Tabs.Screen name="notifications" options={{ title: 'Alertas',    tabBarIcon: ({ focused }) => <TabIcon emoji="🔔" focused={focused} badge={unreadCount} /> }} />
      <Tabs.Screen
        name="logout"
        options={{ title: 'Salir', tabBarIcon: () => <LogoutIcon /> }}
        listeners={{ tabPress: e => e.preventDefault() }}
      />
    </Tabs>
  );
}