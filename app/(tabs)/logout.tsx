import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/src/context/Authcontext';

// Esta pantalla nunca se muestra — el tab la intercepta con un Alert.
// Pero necesita export default válido para Expo Router.
export default function LogoutScreen() {
  const { logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    logout().then(() => router.replace('/(auth)/login'));
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A' }}>
      <ActivityIndicator color="#F97316" size="large" />
    </View>
  );
}