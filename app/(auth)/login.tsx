import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, Checkbox, Icon, TextField } from '@/components/ui';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { isValidEmail } from '@/lib/validation';
import { useAuth } from '@/providers/AuthProvider';
import { LoginError } from '@/services/auth/authService';

/**
 * A1 · Inicio de sesión (01 Acceso)
 * 1–3 Sign in → role home (R1 / C1 / AD1) · 4 wrong credentials / locked → inline error · 5 Recuperar acceso → reset e-mail.
 * AUTH POST /auth/token (OAuth 2.0 + PKCE) · AUTH POST /auth/recover · DEVICE secure storage of refresh token.
 */
export default function LoginScreen() {
  const { login, recover } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    setNotice(null);
    setError(null);
    const errs: typeof fieldErrors = {};
    if (!isValidEmail(email)) errs.email = 'Ingresa tu correo institucional.';
    if (!password) errs.password = 'Ingresa tu contraseña.';
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      // On success the session flips the route guards and index sends the user to their role home.
      await login(email, password, remember);
    } catch (e) {
      setError(e instanceof LoginError ? e.message : 'No pudimos iniciar sesión.');
      setLoading(false);
    }
  };

  const onRecover = async () => {
    setError(null);
    if (!isValidEmail(email)) {
      setFieldErrors({ email: 'Escribe tu correo institucional para recuperar el acceso.' });
      return;
    }
    try {
      await recover(email);
      setNotice(`Te enviamos un correo a ${email.trim()} para restablecer tu acceso.`);
    } catch {
      setError('No pudimos enviar el correo de recuperación. Inténtalo más tarde.');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <View style={styles.logo}>
              <Icon name="feather" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.heroTitle}>Bosque La Primavera</Text>
            <Text style={styles.heroSubtitle}>Respuesta y Monitoreo</Text>
            <Text style={styles.heroCaption}>Cuidar el bosque. Conectar la respuesta.</Text>
          </View>

          <View style={styles.form}>
            <View>
              <Text accessibilityRole="header" style={typography.h2}>
                Bienvenido de nuevo
              </Text>
              <Text style={typography.caption}>Ingresa con tu cuenta institucional.</Text>
            </View>

            <TextField
              label="Correo institucional"
              icon="mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="nombre@brigadas.demo"
              error={fieldErrors.email}
              testID="login-email"
            />
            <TextField
              label="Contraseña"
              secureToggle
              value={password}
              onChangeText={setPassword}
              autoComplete="password"
              placeholder="••••••••"
              error={fieldErrors.password}
              testID="login-password"
              onSubmitEditing={submit}
            />

            <View style={styles.between}>
              <Checkbox label="Recordar sesión" checked={remember} onChange={setRemember} />
              <Button label="Recuperar acceso" variant="link" onPress={onRecover} />
            </View>

            {error ? <Banner tone="danger" message={error} testID="login-error" /> : null}
            {notice ? <Banner tone="success" message={notice} testID="login-notice" /> : null}

            <Button label="Iniciar sesión" icon="arrow-right" loading={loading} onPress={submit} testID="login-submit" />

            <View style={styles.rbac}>
              <Icon name="shield" size={13} color={colors.textMuted} />
              <Text style={typography.caption}>Acceso según tu rol y permisos</Text>
            </View>

            <View style={styles.demo}>
              <Text style={styles.demoTag}>ENTORNO DE DEMOSTRACIÓN</Text>
              <Text style={styles.demoText}>Proyecto universitario · Datos ficticios. No sustituye a los servicios de emergencia.</Text>
              <Text style={styles.demoText}>¿Necesitas una cuenta? Contacta a tu coordinación.</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  hero: { backgroundColor: colors.primary, paddingTop: 72, paddingBottom: spacing.xxl, paddingHorizontal: spacing.xl, gap: 4 },
  logo: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: 36 },
  heroTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '700' },
  heroSubtitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  heroCaption: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  form: { padding: spacing.xl, gap: spacing.md, marginTop: -spacing.md, backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rbac: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  demo: { alignItems: 'center', gap: 6, marginTop: spacing.md },
  demoTag: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  demoText: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
});
