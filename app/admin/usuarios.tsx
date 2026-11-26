import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { UserCard } from '@/components/domain';
import { ActionSheet, Banner, Button, ChipGroup, LoadingState, Screen, ScreenHeader, SearchBar, SelectField, Sheet, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useUsers } from '@/hooks/queries';
import { ROLE_LABELS } from '@/lib/rbac';
import { isValidEmail } from '@/lib/validation';
import { useServices } from '@/providers/ServicesProvider';
import { ApiError } from '@/services/http/errors';
import type { Role, User } from '@/types/domain';

type Filter = 'all' | 'active' | 'suspended';
const ROLE_OPTIONS = (Object.keys(ROLE_LABELS) as Role[]).map((r) => ({ value: r, label: ROLE_LABELS[r] }));

/**
 * AD3 · Usuarios (06 Administración)
 * 1 Invitar usuario → invitation e-mail · 2 Suspend / reactivate (⋮) → status changes · 3 Tab Ajustes → AD4
 * API GET /users?status=&q= · AUTH POST /users/invite · PATCH /users/{id}/status (revoke) · PUT /users/{id}/role
 */
export default function Users() {
  const qc = useQueryClient();
  const { api } = useServices();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const users = useUsers(filter, q.trim());
  const [menuFor, setMenuFor] = useState<User | null>(null);
  const [roleFor, setRoleFor] = useState<User | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState<{ name: string; email: string; role: Role }>({ name: '', email: '', role: 'responder' });
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['users'] }), qc.invalidateQueries({ queryKey: ['roles'] }), qc.invalidateQueries({ queryKey: ['stats'] })]);

  const sendInvite = async () => {
    if (!invite.name.trim() || !isValidEmail(invite.email)) {
      setInviteError('Escribe nombre y un correo válido.');
      return;
    }
    setBusy(true);
    setInviteError(null);
    try {
      await api.users.invite(invite.email.trim().toLowerCase(), invite.name.trim(), invite.role);
      setNotice(`Invitación enviada a ${invite.email.trim().toLowerCase()}.`);
      setInviteOpen(false);
      setInvite({ name: '', email: '', role: 'responder' });
      await refresh();
    } catch (e) {
      setInviteError(e instanceof ApiError ? e.message : 'No pudimos enviar la invitación.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (u: User, status: 'active' | 'suspended') => {
    await api.users.setStatus(u.id, status);
    setNotice(status === 'suspended' ? `${u.name}: cuenta suspendida y sesiones revocadas.` : `${u.name}: cuenta reactivada.`);
    await refresh();
  };

  const changeRole = async (role: string) => {
    if (!roleFor) return;
    await api.users.setRole(roleFor.id, role as Role);
    setNotice(`${roleFor.name} ahora es ${ROLE_LABELS[role as Role]}.`);
    setRoleFor(null);
    await refresh();
  };

  return (
    <Screen
      header={<ScreenHeader eyebrow="La Primavera · Administración / Administrador" title="Usuarios" subtitle="Invita, suspende y reactiva cuentas" />}
    >
      <Button label="Invitar usuario" icon="user-plus" onPress={() => setInviteOpen(true)} />
      <SearchBar value={q} onChangeText={setQ} placeholder="Buscar por nombre o correo" testID="user-search" />
      <ChipGroup<Filter>
        accessibilityLabel="Filtrar cuentas"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Todas' },
          { value: 'active', label: 'Activas' },
          { value: 'suspended', label: 'Suspendidas' },
        ]}
      />
      <Banner tone="info" icon="info" message="Suspender una cuenta revoca de inmediato sus sesiones activas." />
      {notice ? <Banner tone="success" message={notice} testID="user-notice" /> : null}

      {users.isLoading ? (
        <LoadingState />
      ) : (
        <View style={styles.list}>
          {(users.data ?? []).map((u) => (
            <UserCard key={u.id} user={u} onMenu={() => setMenuFor(u)} />
          ))}
        </View>
      )}

      <ActionSheet
        visible={Boolean(menuFor)}
        title={menuFor?.name ?? ''}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                menuFor.status === 'suspended'
                  ? { label: 'Reactivar cuenta', icon: 'user-check' as const, onPress: () => void setStatus(menuFor, 'active') }
                  : { label: 'Suspender cuenta', icon: 'user-x' as const, danger: true, onPress: () => void setStatus(menuFor, 'suspended') },
                { label: 'Cambiar rol', icon: 'shield' as const, onPress: () => setRoleFor(menuFor) },
              ]
            : []
        }
      />

      <Sheet visible={Boolean(roleFor)} title={`Rol de ${roleFor?.name ?? ''}`} onClose={() => setRoleFor(null)}>
        <SelectField label="Nuevo rol" value={roleFor?.role ?? null} options={ROLE_OPTIONS} onChange={changeRole} />
      </Sheet>

      <Sheet visible={inviteOpen} title="Invitar usuario" onClose={() => setInviteOpen(false)}>
        <TextField label="Nombre completo" value={invite.name} onChangeText={(name) => setInvite((s) => ({ ...s, name }))} testID="invite-name" />
        <TextField label="Correo institucional" value={invite.email} autoCapitalize="none" keyboardType="email-address" onChangeText={(email) => setInvite((s) => ({ ...s, email }))} testID="invite-email" />
        <SelectField label="Rol" value={invite.role} options={ROLE_OPTIONS} onChange={(role) => setInvite((s) => ({ ...s, role: role as Role }))} />
        {inviteError ? <Banner tone="danger" message={inviteError} /> : null}
        <Button label="Enviar invitación" icon="send" loading={busy} onPress={sendInvite} testID="send-invite" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.md } });
