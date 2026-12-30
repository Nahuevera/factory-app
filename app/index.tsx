import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/Authcontext';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
      <ActivityIndicator color="#EA580C" size="large" />
    </View>
  );
  return <Redirect href={user ? '/(tabs)/production' : '/(auth)/login'} />;
}