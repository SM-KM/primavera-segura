import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Banner, Button, Card, Icon, StatusScreen, Tag } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { ROLE_CAPABILITIES, ROLE_LABELS, roleHome } from '@/lib/rbac';
import { useSession } from '@/providers/AuthProvider';
import { useServices } from '@/providers/ServicesProvider';

/**
 * E2 · Acceso denegado SEG-403 (07 Estados)
 * 1 Volver a mi inicio operativo → role home (R1 for responders) · 2 Contactar a coordinación → message to coordinator
 * AUTH RBAC check returns 403 · API POST /access-requests (role review)
 */
export default function AccessDenied() {
  const router = useRouter();
  const session = useSession();
  const { api } = useServices();
  const { motivo } = useLocalSearchParams<{ motivo?: string }>();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  const requestReview = async () => {
    setSending(true);
    setError(false);
    try {
      await api.accessRequests.create(motivo ?? 'Solicitud de revisión de rol');
      setSent(true);
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <StatusScreen
      testID="access-denied"
      eyebrow="La Primavera · Estados"
      headerTitle="Acceso restringido"
      icon="shield-off"
      tone="danger"
      code="SEG-403"
      title="Esta función requiere otro rol"
      message="Tu sesión sigue activa. Puedes volver a tu inicio o pedir una revisión de rol."
      actions={
        <>
          <Button label="Volver a mi inicio operativo" icon="home" onPress={() => router.dismissTo(roleHome(session.role))} />
          <Button label="Contactar a coordinación" variant="secondary" icon="message-circle" loading={sending} disabled={sent} onPress={requestReview} />
        </>
      }
    >
      <Card>
        <View style={styles.row}>
          <Icon name="user" color={colors.textMuted} />
          <View style={styles.flex}>
            <Text style={styles.strong}>{session.claims.name}</Text>
            <Text style={styles.meta}>{session.claims.email}</Text>
          </View>
          <Tag label={ROLE_LABELS[session.role]} tone="primary" />
        </View>
        {motivo ? <Text style={styles.meta}>{motivo}</Text> : null}
      </Card>
      <Card tone="muted">
        <Text style={styles.strong}>Con tu rol puedes:</Text>
        {ROLE_CAPABILITIES[session.role].map((c) => (
          <View key={c} style={styles.row}>
            <Icon name="check" size={14} color={colors.primary} />
            <Text style={styles.meta}>{c}</Text>
          </View>
        ))}
      </Card>
      {sent ? <Banner tone="success" message="Solicitud enviada a coordinación para revisar tu rol." testID="access-request-sent" /> : null}
      {error ? <Banner tone="danger" message="No pudimos enviar la solicitud. Inténtalo más tarde." /> : null}
      <Text style={styles.meta}>Si necesitas esta función para tu trabajo, solicita una revisión de rol a tu coordinación.</Text>
    </StatusScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
  strong: { fontSize: 14, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
});
