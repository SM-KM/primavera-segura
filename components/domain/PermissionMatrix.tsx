import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import { colors, spacing } from '@/constants/theme';
import { ROLE_SHORT } from '@/lib/rbac';
import type { Permission, Role } from '@/types/domain';

const ROLES: Role[] = ['responder', 'coordinator', 'admin'];

/** AD4 · Permission matrix RES / COO / ADM (least privilege). */
export function PermissionMatrix({ permissions }: { permissions: Permission[] }) {
  return (
    <View testID="permission-matrix">
      <View style={[styles.row, styles.head]}>
        <Text style={[styles.cellLabel, styles.headText]}>Permiso</Text>
        {ROLES.map((r) => (
          <Text key={r} style={[styles.cell, styles.headText]}>
            {ROLE_SHORT[r]}
          </Text>
        ))}
      </View>
      {permissions.map((p) => (
        <View key={p.key} style={styles.row}>
          <Text style={styles.cellLabel}>{p.label}</Text>
          {ROLES.map((r) => {
            const granted = p.roles.includes(r);
            return (
              <View key={r} style={styles.cell} accessibilityLabel={`${p.label} · ${ROLE_SHORT[r]}: ${granted ? 'permitido' : 'no permitido'}`}>
                <Icon name={granted ? 'check' : 'minus'} size={14} color={granted ? colors.primary : colors.textSubtle} />
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  head: { borderBottomColor: colors.textSubtle },
  headText: { fontWeight: '800', fontSize: 11, color: colors.textMuted },
  cellLabel: { flex: 1, fontSize: 12, color: colors.text },
  cell: { width: 44, alignItems: 'center', textAlign: 'center' },
});
