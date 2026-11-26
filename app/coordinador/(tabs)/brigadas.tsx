import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BrigadeCard, SeverityTag } from '@/components/domain';
import { Banner, Button, Card, DemoNotice, LoadingState, Screen, ScreenHeader, SectionHeader, SelectField, Tag, TextField } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { qk, useBrigadePositions } from '@/hooks/queries';
import { useServices } from '@/providers/ServicesProvider';
import { ApiError } from '@/services/http/errors';

/**
 * C4 · Brigadas y misiones (03 Coordinación)
 * 1 Asignar misión → push to the brigade (system-triggered → R1) · 2 Ver mapa → C3 · 3 Tab Informes → C5
 * API POST /missions (+ push) · GEO GET /brigades/positions (polling) · API GET /incidents?status=pending
 */
export default function BrigadesAndMissions() {
  const router = useRouter();
  const qc = useQueryClient();
  const { api } = useServices();
  const brigades = useBrigadePositions();
  const pending = useQuery({ queryKey: ['incidents', 'pending'], queryFn: api.incidents.pending });

  const [pickedIncidentId, setIncidentId] = useState<string | null>(null);
  const [pickedBrigadeId, setBrigadeId] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [errors, setErrors] = useState<{ incident?: string; brigade?: string; instruction?: string }>({});
  const [assigning, setAssigning] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const all = brigades.data ?? [];
  const available = all.filter((b) => b.status === 'available');
  const inField = all.filter((b) => b.status === 'in_field');
  const pendingItems = pending.data?.items ?? [];
  // Default to the first pending incident / first available brigade until the user picks one.
  const incidentId = pickedIncidentId ?? pendingItems[0]?.id ?? null;
  const brigadeId = pickedBrigadeId ?? available[0]?.id ?? null;
  const selectedIncident = pendingItems.find((i) => i.id === incidentId);
  const selectedBrigade = available.find((b) => b.id === brigadeId);

  const assign = async () => {
    const errs: typeof errors = {};
    if (!incidentId) errs.incident = 'Selecciona un incidente pendiente.';
    if (!brigadeId) errs.brigade = 'Selecciona una brigada disponible.';
    if (instruction.trim().length < 5) errs.instruction = 'Escribe una instrucción clara (mínimo 5 caracteres).';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setAssigning(true);
    setResult(null);
    try {
      const m = await api.missions.assign(incidentId!, brigadeId!, instruction.trim());
      setResult({ tone: 'success', text: `Misión asignada a ${m.brigade.name}. Se envió la notificación a la brigada.` });
      setInstruction('');
      setIncidentId(null);
      setBrigadeId(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.brigadePositions }),
        qc.invalidateQueries({ queryKey: ['incidents'] }),
        qc.invalidateQueries({ queryKey: ['brigades'] }),
      ]);
    } catch (e) {
      if (e instanceof ApiError && e.status !== 403) setResult({ tone: 'danger', text: e.message });
    } finally {
      setAssigning(false);
    }
  };

  const shortName = selectedBrigade?.name.replace('Brigada ', '');

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Coordinación / Coordinador" title="Brigadas y misiones" subtitle="Asigna y da seguimiento en campo" />}>
      <DemoNotice text="Vista de coordinación · Puedes asignar misiones y supervisar el avance de las brigadas." />
      <View style={styles.tags} testID="availability">
        <Tag label={`${inField.length} en campo`} tone="info" />
        <Tag label={`${available.length} disponibles`} tone="success" />
        <Tag label={`${all.reduce((n, b) => n + b.members, 0)} integrantes`} />
      </View>

      <SectionHeader title="Nueva asignación" />
      <Card>
        {selectedIncident ? (
          <View style={styles.between}>
            <Text style={styles.caption}>
              {selectedIncident.folio} · {selectedIncident.zone}
            </Text>
            <SeverityTag severity={selectedIncident.severity} />
          </View>
        ) : null}
        <SelectField
          label="Incidente pendiente"
          value={incidentId}
          options={pendingItems.map((i) => ({ value: i.id, label: i.title, description: `${i.folio} · ${i.zone}` }))}
          onChange={setIncidentId}
          error={errors.incident}
          placeholder={pendingItems.length ? 'Seleccionar' : 'Sin incidentes pendientes'}
        />
        <SelectField
          label="Brigada disponible"
          value={brigadeId}
          options={available.map((b) => ({ value: b.id, label: `${b.name.replace('Brigada ', '')} · ${b.members} integrantes${b.distanceKm ? ` · A ${b.distanceKm} km` : ''}` }))}
          onChange={setBrigadeId}
          error={errors.brigade}
          placeholder={available.length ? 'Seleccionar' : 'Sin brigadas disponibles'}
        />
        <TextField label="Instrucción de misión" value={instruction} onChangeText={setInstruction} placeholder="Ej. Verificar desde un punto seguro e informar." multiline error={errors.instruction} testID="mission-instruction" />
        <Button label={shortName ? `Asignar misión a ${shortName}` : 'Asignar misión'} icon="send" loading={assigning} onPress={assign} testID="assign-mission" />
      </Card>
      {result ? <Banner tone={result.tone} message={result.text} testID="assign-result" /> : null}

      <SectionHeader title="Seguimiento en campo" actionLabel="Ver mapa" onAction={() => router.navigate('/coordinador/zonas')} />
      {brigades.isLoading ? (
        <LoadingState />
      ) : (
        <View style={styles.list}>
          {inField.map((b) => (
            <BrigadeCard key={b.id} brigade={b} />
          ))}
        </View>
      )}
      {available.length ? <Text style={styles.caption}>{available.map((b) => b.name.replace('Brigada ', '')).join(' y ')} permanece disponible en base.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  caption: { fontSize: 12, color: colors.textMuted },
  list: { gap: spacing.md },
});
