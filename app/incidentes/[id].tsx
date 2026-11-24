import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { IncidentTags } from '@/components/domain';
import { MapCanvas } from '@/components/map/MapCanvas';
import {
  ActionSheet,
  Banner,
  Button,
  Card,
  ChipGroup,
  ErrorState,
  Icon,
  LoadingState,
  PromptSheet,
  Screen,
  ScreenHeader,
  SectionHeader,
  Sheet,
  Tag,
  TextField,
  Timeline,
} from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { qk, useBrigadePosition, useIncident, useMyPosition, useTimeline } from '@/hooks/queries';
import { formatCoords, formatTime, STATUS_LABELS } from '@/lib/format';
import { useSession } from '@/providers/AuthProvider';
import { useServices } from '@/providers/ServicesProvider';
import { isForbidden } from '@/services/http/errors';
import type { IncidentStatus, Severity, TimelineEvent } from '@/types/domain';

const STATUS_CHOICES: IncidentStatus[] = ['en_ruta', 'en_atencion', 'cerrado'];

/**
 * R4 · Detalle de incidente (02 Operación) — shared by the three roles (C3 and AD2 also open it).
 * 1 Ver mapa → R2 · 2 Actualizar estado (queued offline) · 3 Añadir avance · 4 Back → R3 · 5 Edit without permission → E2
 * API incident + timeline · GEO brigade position · API PATCH status / POST events · SYNC enqueue offline
 */
export default function IncidentDetail() {
  const { id, editar } = useLocalSearchParams<{ id: string; editar?: string }>();
  const router = useRouter();
  const session = useSession();
  const qc = useQueryClient();
  const { api, sync } = useServices();

  const incident = useIncident(id);
  const timeline = useTimeline(id);
  const gps = useMyPosition();
  const inc = incident.data?.data;
  const brigadePos = useBrigadePosition(inc?.assignedBrigadeId);

  const [statusOpen, setStatusOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(editar === '1');
  const [localStatus, setLocalStatus] = useState<IncidentStatus | null>(null);
  const [localEvents, setLocalEvents] = useState<TimelineEvent[]>([]);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit form starts from the loaded record; only the fields the user touches are kept in state.
  const [editDraft, setEditDraft] = useState<{ title?: string; description?: string; severity?: Severity }>({});
  const editTitle = editDraft.title ?? inc?.title ?? '';
  const editDescription = editDraft.description ?? inc?.description ?? '';
  const editSeverity = editDraft.severity ?? inc?.severity ?? 'media';
  const setEditTitle = (title: string) => setEditDraft((d) => ({ ...d, title }));
  const setEditDescription = (description: string) => setEditDraft((d) => ({ ...d, description }));
  const setEditSeverity = (severity: Severity) => setEditDraft((d) => ({ ...d, severity }));

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.incident(id) });
    void qc.invalidateQueries({ queryKey: ['incidents'] });
    void qc.invalidateQueries({ queryKey: qk.mission });
  };

  const goBack = () => {
    if (router.canGoBack()) return router.back();
    router.navigate(session.role === 'responder' ? '/responder/incidentes' : session.role === 'admin' ? '/admin/incidentes' : '/coordinador/zonas');
  };

  const openMap = () => {
    if (session.role === 'responder') router.navigate({ pathname: '/responder/mapa', params: { incidente: id } });
    else router.navigate('/coordinador/zonas');
  };

  const changeStatus = async (status: IncidentStatus) => {
    setBusy(true);
    try {
      const res = await sync.performOrQueue({ kind: 'incident.status', payload: { incidentId: id, status } }, () => api.incidents.updateStatus(id, status));
      setLocalStatus(status);
      setNotice(
        res.queued
          ? { tone: 'warning', text: 'Sin conexión: el cambio de estado se guardó y se enviará al sincronizar.' }
          : { tone: 'success', text: `Estado actualizado: ${STATUS_LABELS[status]}.` },
      );
      if (!res.queued) {
        refresh();
        void qc.invalidateQueries({ queryKey: qk.timeline(id) });
      }
    } catch (e) {
      if (!isForbidden(e)) setNotice({ tone: 'warning', text: 'No pudimos actualizar el estado.' });
    } finally {
      setBusy(false);
    }
  };

  const addEvent = async (title: string) => {
    setBusy(true);
    try {
      const res = await sync.performOrQueue({ kind: 'incident.event', payload: { incidentId: id, title } }, () => api.incidents.addEvent(id, title));
      setEventOpen(false);
      if (res.queued) {
        setLocalEvents((ev) => [{ id: res.item.id, incidentId: id, at: res.item.createdAt, title, detail: 'Pendiente de sincronizar' }, ...ev]);
        setNotice({ tone: 'warning', text: 'Sin conexión: el avance se guardó y se enviará al sincronizar.' });
      } else {
        await qc.invalidateQueries({ queryKey: qk.timeline(id) });
        setNotice({ tone: 'success', text: 'Avance añadido a la cronología.' });
      }
    } finally {
      setBusy(false);
    }
  };

  /** The API enforces RBAC: a responder gets 403 here and is taken to E2. */
  const saveEdit = async () => {
    setBusy(true);
    try {
      await api.incidents.edit(id, { title: editTitle.trim(), description: editDescription.trim(), severity: editSeverity });
      setEditOpen(false);
      setNotice({ tone: 'success', text: 'Registro corregido. El cambio quedó en la bitácora.' });
      refresh();
      void qc.invalidateQueries({ queryKey: qk.timeline(id) });
    } catch (e) {
      setEditOpen(false);
      if (!isForbidden(e)) setNotice({ tone: 'warning', text: 'No pudimos guardar la corrección.' });
    } finally {
      setBusy(false);
    }
  };

  if (incident.isLoading) return <LoadingState />;
  if (!inc) return <ErrorState message="No encontramos el incidente." onRetry={() => void incident.refetch()} />;

  const shownStatus = localStatus ?? inc.status;
  const events = [...localEvents, ...(timeline.data?.data ?? [])];

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <ScreenHeader
          eyebrow="La Primavera · Operación"
          title="Detalle de incidente"
          subtitle={`${inc.folio} · Reportado ${formatTime(inc.reportedAt)}`}
          onBack={goBack}
          right={<Button label="Corregir registro" variant="link" onPress={() => setEditOpen(true)} />}
        />
      }
      footer={<Button label="Actualizar estado" icon="clipboard" loading={busy && statusOpen} onPress={() => setStatusOpen(true)} testID="update-status" />}
    >
      <IncidentTags incident={{ ...inc, status: shownStatus }} />
      <Text style={styles.title}>{inc.title}</Text>
      <Text style={styles.body}>{inc.description}</Text>
      {incident.data?.fromCache ? <Tag label="Datos guardados en el dispositivo" tone="warning" /> : null}
      {notice ? <Banner tone={notice.tone} message={notice.text} testID="detail-notice" /> : null}

      <Card>
        <View style={styles.row}>
          <Icon name="map-pin" color={colors.textMuted} />
          <View style={styles.flex}>
            <Text style={styles.strong}>{inc.zone}</Text>
            <Text style={styles.meta}>{inc.sector}</Text>
          </View>
          <Button label="Ver mapa" variant="link" onPress={openMap} />
        </View>
        <Text style={styles.meta}>
          {formatCoords(inc.location.lat, inc.location.lng)} · Precisión GPS ±{inc.location.accuracy ?? '—'} m
        </Text>
      </Card>

      <MapCanvas height={200} testID="detail-map" focus={inc.location} incidents={[inc]} me={gps.data ?? null} brigades={[]} />

      <SectionHeader title="Equipo asignado" />
      <Card testID="assigned-team">
        {inc.assignedBrigadeName ? (
          <>
            <View style={styles.row}>
              <Icon name="users" color={colors.textMuted} />
              <View style={styles.flex}>
                <Text style={styles.strong}>{inc.assignedBrigadeName}</Text>
                <Text style={styles.meta}>Responsable de misión</Text>
              </View>
            </View>
            {brigadePos.data ? <Text style={styles.meta}>Última posición GPS {formatTime(brigadePos.data.at)}</Text> : null}
          </>
        ) : (
          <Text style={styles.meta}>Sin brigada asignada todavía.</Text>
        )}
      </Card>

      <SectionHeader title="Cronología" actionLabel="Añadir avance" onAction={() => setEventOpen(true)} />
      <Card>{events.length ? <Timeline items={events} testID="timeline" /> : <Text style={styles.meta}>Sin eventos.</Text>}</Card>

      <ActionSheet
        visible={statusOpen}
        title="Actualizar estado"
        onClose={() => setStatusOpen(false)}
        actions={STATUS_CHOICES.filter((s) => s !== shownStatus).map((s) => ({ label: STATUS_LABELS[s], icon: 'check-circle', onPress: () => void changeStatus(s) }))}
      />
      <PromptSheet
        visible={eventOpen}
        title="Añadir avance"
        label="¿Qué ocurrió?"
        placeholder="Ej. Llegamos al punto, paciente estable"
        confirmLabel="Guardar avance"
        minLength={3}
        loading={busy}
        onConfirm={addEvent}
        onClose={() => setEventOpen(false)}
      />
      <Sheet visible={editOpen} title="Corregir registro" onClose={() => setEditOpen(false)}>
        <TextField label="Título" value={editTitle} onChangeText={setEditTitle} />
        <TextField label="Descripción" value={editDescription} onChangeText={setEditDescription} multiline />
        <ChipGroup<Severity>
          accessibilityLabel="Severidad"
          value={editSeverity}
          onChange={setEditSeverity}
          options={[
            { value: 'baja', label: 'Baja' },
            { value: 'media', label: 'Media' },
            { value: 'alta', label: 'Alta' },
          ]}
        />
        <Button label="Guardar corrección" loading={busy} onPress={saveEdit} testID="save-edit" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  body: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  flex: { flex: 1 },
  strong: { fontSize: 14, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
});
