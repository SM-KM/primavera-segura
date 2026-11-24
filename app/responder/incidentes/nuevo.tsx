import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Banner, Button, Card, ChipGroup, Icon, ListRow, Screen, ScreenHeader, SectionHeader, SelectField, TextField } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { config } from '@/constants/config';
import { useCatalog } from '@/hooks/queries';
import { formatBytes, formatCoords } from '@/lib/format';
import { emptyDraft, validateEvidence, validateIncidentDraft, type DraftErrors, type IncidentDraft } from '@/lib/validation';
import { useSession } from '@/providers/AuthProvider';
import { useServices } from '@/providers/ServicesProvider';
import { localId } from '@/services/sync/queue';
import type { IncidentType, Severity } from '@/types/domain';
import { useQueryClient } from '@tanstack/react-query';

/**
 * R5 · Registrar incidente (02 Operación)
 * 1 Registrar → R6 · 2 Missing required fields → inline errors · 3 Ajustar ubicación → R2
 * 4 Guardar borrador → saved on device · 5 Back → R3
 * API catalog + zones · DEVICE GPS + camera · FILES POST /uploads · API POST /incidents · SYNC queued upload without signal
 */
export default function RegisterIncident() {
  const router = useRouter();
  const session = useSession();
  const qc = useQueryClient();
  const { api, files, sync, drafts, device } = useServices();
  const { types, zones } = useCatalog();

  const [draft, setDraft] = useState<IncidentDraft>(() => emptyDraft(session.claims.name));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [gpsState, setGpsState] = useState<'idle' | 'capturing' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const loaded = useRef(false);

  const update = <K extends keyof IncidentDraft>(key: K, value: IncidentDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSavedNotice(false);
  };

  const captureGps = useCallback(async () => {
    setGpsState('capturing');
    try {
      const fix = await device.location.getCurrentPosition();
      setDraft((d) => ({ ...d, location: fix }));
      setErrors((e) => ({ ...e, location: undefined }));
      setGpsState('idle');
    } catch {
      setGpsState('error');
    }
  }, [device.location]);

  // Restore a saved draft (and a location adjusted in R2); otherwise capture GPS.
  useEffect(() => {
    let alive = true;
    drafts.load().then((saved) => {
      if (!alive) return;
      loaded.current = true;
      if (saved) setDraft({ ...emptyDraft(session.claims.name), ...saved });
      if (!saved?.location) void captureGps();
    });
    const unsub = drafts.subscribe((d) => d?.location && setDraft((cur) => ({ ...cur, location: d.location })));
    return () => {
      alive = false;
      unsub();
    };
  }, [drafts, captureGps, session.claims.name]);

  const addEvidence = async (source: 'camera' | 'library') => {
    const file = source === 'camera' ? await device.media.takePhoto() : await device.media.pickFromLibrary();
    if (!file) return;
    const next = [...draft.evidence, file];
    const err = validateEvidence(next);
    if (err) {
      setErrors((e) => ({ ...e, evidence: err }));
      return;
    }
    update('evidence', next);
  };

  const saveDraft = async () => {
    await drafts.save(draft);
    setSavedNotice(true);
  };

  const adjustOnMap = async () => {
    await drafts.save(draft);
    router.navigate({ pathname: '/responder/mapa', params: { modo: 'ubicacion' } });
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.navigate('/responder/incidentes'));

  const submit = async () => {
    setSubmitError(null);
    const errs = validateIncidentDraft(draft);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSubmitting(true);
    const payload = {
      clientId: localId('inc'),
      type: draft.type!,
      severity: draft.severity!,
      title: draft.title.trim() || `${types.data?.data.find((t) => t.id === draft.type)?.label ?? 'Incidente'} en ${draft.zone}`,
      description: draft.description.trim(),
      zone: draft.zone,
      sector: draft.sector.trim(),
      location: draft.location!,
      affectedPeople: Number(draft.affectedPeople),
      reporterName: draft.reporterName.trim(),
      evidence: [] as string[],
    };
    try {
      const res = await sync.performOrQueue({ kind: 'incident.create', payload: { ...payload, evidenceFiles: draft.evidence } }, async () => {
        const keys: string[] = [];
        for (const f of draft.evidence) keys.push(await files.uploadEvidence(f));
        return api.incidents.create({ ...payload, evidence: keys });
      });
      await drafts.clear();
      void qc.invalidateQueries({ queryKey: ['incidents'] });
      router.replace({
        pathname: '/responder/incidentes/registro-correcto',
        params: res.queued
          ? { queued: '1', titulo: payload.title, zona: payload.zone, severidad: payload.severity }
          : { folio: res.result.folio, id: res.result.id, titulo: res.result.title, zona: res.result.zone, severidad: res.result.severity },
      });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'No pudimos registrar el incidente.');
      setSubmitting(false);
    }
  };

  const typeOptions = (types.data?.data ?? []).map((t) => ({ value: t.id, label: t.label }));
  const zoneOptions = (zones.data?.data ?? []).map((z) => ({ value: z.id, label: z.label }));
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Screen
      edges={['top']}
      header={<ScreenHeader eyebrow="La Primavera · Operación / Rescatista" title="Registrar incidente" subtitle="Captura en campo" onBack={goBack} right={<View />} />}
      footer={
        <View style={styles.footer}>
          <Button label="Guardar borrador" variant="secondary" style={styles.flex} onPress={saveDraft} />
          <Button label="Registrar incidente" style={styles.flex} loading={submitting} onPress={submit} testID="submit-incident" />
        </View>
      }
    >
      <Banner tone="warning" icon="shield" title="Tu seguridad primero" message="Registra el incidente solo desde un punto seguro. Ante riesgo inmediato, comunícate por radio con coordinación." />
      {savedNotice ? <Banner tone="success" message="Borrador guardado en el dispositivo." testID="draft-saved" /> : null}
      {hasErrors ? <Banner tone="danger" message="Revisa los campos marcados." testID="form-errors" /> : null}
      {submitError ? <Banner tone="danger" message={submitError} /> : null}

      <SectionHeader title="Datos del incidente" />
      <SelectField label="Tipo de incidente" value={draft.type} options={typeOptions} onChange={(v) => update('type', v as IncidentType)} error={errors.type} testID="field-type" />
      <View style={styles.group}>
        <Text style={styles.label}>Severidad</Text>
        <ChipGroup<Severity>
          accessibilityLabel="Severidad"
          value={draft.severity}
          onChange={(v) => update('severity', v)}
          options={[
            { value: 'baja', label: 'Baja' },
            { value: 'media', label: 'Media' },
            { value: 'alta', label: 'Alta' },
          ]}
        />
        {errors.severity ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.severity}
          </Text>
        ) : null}
      </View>
      <TextField label="Título (opcional)" value={draft.title} onChangeText={(v) => update('title', v)} placeholder="Ej. Excursionista lesionado" />
      <TextField label="Descripción" multiline value={draft.description} onChangeText={(v) => update('description', v)} error={errors.description} placeholder="¿Qué ocurre? ¿Cuántas personas? ¿Riesgos?" testID="field-description" />

      <SectionHeader title="Ubicación" />
      <SelectField label="Zona" value={draft.zone || null} options={zoneOptions} onChange={(v) => update('zone', v)} error={errors.zone} testID="field-zone" />
      <TextField label="Sector / referencia" value={draft.sector} onChangeText={(v) => update('sector', v)} placeholder="Ej. Sendero principal, km 2" />
      <Card tone={errors.location ? 'danger' : 'muted'} testID="gps-card">
        <View style={styles.gpsRow}>
          <Icon name="crosshair" color={colors.primary} />
          <View style={styles.flex}>
            <Text style={styles.gpsTitle}>{gpsState === 'capturing' ? 'Capturando GPS…' : draft.location ? 'GPS capturado' : 'Sin ubicación'}</Text>
            {draft.location ? (
              <Text style={styles.meta}>
                {formatCoords(draft.location.lat, draft.location.lng)} · ±{Math.round(draft.location.accuracy ?? 0)} m
              </Text>
            ) : null}
            {gpsState === 'error' ? <Text style={styles.error}>No pudimos obtener tu GPS. Ajusta la ubicación en el mapa.</Text> : null}
            {errors.location ? <Text style={styles.error}>{errors.location}</Text> : null}
          </View>
        </View>
        <View style={styles.footer}>
          <Button label="Recapturar" icon="refresh-cw" variant="secondary" compact style={styles.flex} onPress={captureGps} />
          <Button label="Ajustar ubicación en el mapa" icon="map-pin" variant="secondary" compact style={styles.flex} onPress={adjustOnMap} />
        </View>
      </Card>

      <SectionHeader title="Evidencia" />
      <Text style={styles.meta}>
        Fotos o archivos · máximo {config.evidence.maxFiles} × 10 MB
      </Text>
      {draft.evidence.map((f) => (
        <ListRow
          key={f.uri}
          icon="image"
          title={f.name}
          subtitle={formatBytes(f.sizeBytes)}
          right={<Button label="Quitar" variant="link" onPress={() => update('evidence', draft.evidence.filter((x) => x.uri !== f.uri))} />}
        />
      ))}
      {errors.evidence ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errors.evidence}
        </Text>
      ) : null}
      <View style={styles.footer}>
        <Button label="Tomar foto" icon="camera" variant="secondary" compact style={styles.flex} disabled={draft.evidence.length >= config.evidence.maxFiles} onPress={() => addEvidence('camera')} />
        <Button label="Adjuntar archivo" icon="paperclip" variant="secondary" compact style={styles.flex} disabled={draft.evidence.length >= config.evidence.maxFiles} onPress={() => addEvidence('library')} />
      </View>

      <SectionHeader title="Personas" />
      <TextField label="Personas afectadas" keyboardType="number-pad" value={draft.affectedPeople} onChangeText={(v) => update('affectedPeople', v)} error={errors.affectedPeople} />
      <TextField label="Quién reporta" value={draft.reporterName} onChangeText={(v) => update('reporterName', v)} error={errors.reporterName} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  group: { gap: 6 },
  label: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 12 },
  gpsRow: { flexDirection: 'row', gap: spacing.md },
  gpsTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
});
