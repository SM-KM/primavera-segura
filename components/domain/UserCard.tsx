import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Tag } from '@/components/ui/Tag';
import { colors, spacing } from '@/constants/theme';
import { ROLE_LABELS } from '@/lib/rbac';
import type { User } from '@/types/domain';

const STATUS: Record<User['status'], { label: string; tone: 'success' | 'danger' | 'info' }> = {
  active: { label: 'Activa', tone: 'success' },
  suspended: { label: 'Suspendida', tone: 'danger' },
  invited: { label: 'Invitada', tone: 'info' },
};

/** AD3 · user card: role, brigade, status, ⋮ menu. */
export function UserCard({ user, onMenu }: { user: User; onMenu?: () => void }) {
  return (
    <Card testID={`user-${user.id}`}>
      <View style={styles.row}>
        <Avatar name={user.name} size={40} />
        <View style={styles.body}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.meta}>{user.email}</Text>
          <View style={styles.tags}>
            <Tag label={ROLE_LABELS[user.role]} tone={user.role === 'admin' ? 'admin' : 'primary'} />
            {user.brigadeName ? <Tag label={user.brigadeName} /> : null}
            <Tag label={STATUS[user.status].label} tone={STATUS[user.status].tone} />
          </View>
        </View>
        {onMenu ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Opciones de ${user.name}`} onPress={onMenu} hitSlop={10}>
            <Icon name="more-vertical" color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 },
});
