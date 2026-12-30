import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView, StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '@/src/context/Authcontext';

const PRIMARY      = '#3B82F6';
const REMEMBER_KEY = 'factory_remember_credentials';

export default function LoginScreen() {
  const { login } = useAuth();
  const router    = useRouter();

  const [email,      setEmail]      = useState('');
  const [password,   setPassword]   = useState('');
  const [showPass,   setShowPass]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [remember,   setRemember]   = useState(false);
  const [initLoaded, setInitLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(REMEMBER_KEY);
        if (stored) {
          const { email: e, password: p } = JSON.parse(stored);
          setEmail(e);
          setPassword(p);
          setRemember(true);
        }
      } catch (_) {}
      finally { setInitLoaded(true); }
    })();
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Completá los dos campos');
      return;
    }
    setLoading(true);
    setError('');
    const result = await login(email.trim().toLowerCase(), password.trim());
    setLoading(false);
    if (result.success) {
      if (remember) {
        await SecureStore.setItemAsync(REMEMBER_KEY, JSON.stringify({
          email: email.trim().toLowerCase(), password: password.trim(),
        }));
      } else {
        await SecureStore.deleteItemAsync(REMEMBER_KEY).catch(() => {});
      }
      router.replace('/(tabs)/production');
    } else {
      setError(result.error ?? 'Error al iniciar sesión');
    }
  };

  if (!initLoaded) return null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={s.logoSection}>
          <View style={s.logoWrapper}>
            <Text style={s.logoEmoji}>🏭</Text>
            <Text style={s.logoText}>MichiMix</Text>
          </View>
          <Text style={s.appRole}>FÁBRICA</Text>
        </View>

        {/* Card */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Iniciá sesión</Text>

          {error ? (
            <View style={s.errorBox}>
              <Text style={s.errorText}>⚠️  {error}</Text>
            </View>
          ) : null}

          <View style={s.field}>
            <Text style={s.label}>Email</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={setEmail}
              placeholder="tu@email.com"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              returnKeyType="next"
            />
          </View>

          <View style={s.field}>
            <Text style={s.label}>Contraseña</Text>
            <View style={s.passwordRow}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPass}
                autoCapitalize="none"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity onPress={() => setShowPass(v => !v)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={s.togglePassText}>{showPass ? 'Ocultar' : 'Ver'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={s.rememberRow} onPress={() => setRemember(v => !v)} activeOpacity={0.7}>
            <View style={[s.checkbox, remember && s.checkboxActive]}>
              {remember && <Text style={s.checkmark}>✓</Text>}
            </View>
            <Text style={s.rememberText}>Recordar mis datos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.btn, loading && s.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>Ingresar</Text>
            }
          </TouchableOpacity>
        </View>

        <Text style={s.footer}>Michimix Sistema © 2026</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container:      { flexGrow: 1, backgroundColor: PRIMARY, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  logoSection:    { alignItems: 'center', marginBottom: 36 },
  logoWrapper:    { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, paddingHorizontal: 28, paddingVertical: 18, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', gap: 6 },
  logoEmoji:      { fontSize: 44 },
  logoText:       { fontSize: 28, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  appRole:        { fontSize: 11, color: 'rgba(255,255,255,0.7)', letterSpacing: 4, fontWeight: '600' },
  card:           { backgroundColor: '#fff', borderRadius: 22, padding: 28, elevation: 10 },
  cardTitle:      { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 22 },
  errorBox:       { backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FCA5A5', borderRadius: 12, padding: 13, marginBottom: 18 },
  errorText:      { color: '#DC2626', fontSize: 13, fontWeight: '600' },
  field:          { marginBottom: 18 },
  label:          { fontSize: 13, fontWeight: '600', color: '#6B7280', marginBottom: 7 },
  input:          { borderWidth: 2, borderColor: '#E5E7EB', borderRadius: 13, paddingHorizontal: 15, paddingVertical: 13, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB' },
  passwordRow:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  togglePassText: { color: PRIMARY, fontWeight: '700', fontSize: 13 },
  rememberRow:    { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  checkbox:       { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', backgroundColor: '#F9FAFB', justifyContent: 'center', alignItems: 'center' },
  checkboxActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  checkmark:      { color: '#fff', fontSize: 13, fontWeight: '800' },
  rememberText:   { fontSize: 14, color: '#374151', fontWeight: '500' },
  btn:            { backgroundColor: PRIMARY, borderRadius: 13, paddingVertical: 16, alignItems: 'center', elevation: 5 },
  btnDisabled:    { opacity: 0.65 },
  btnText:        { color: '#fff', fontWeight: '800', fontSize: 16 },
  footer:         { textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 32 },
});