import { ActivityIndicator } from 'react-native';
import { ListRow } from '@/components/ui/ListRow';
import { Tag } from '@/components/ui/Tag';
import { colors } from '@/constants/theme';
import { formatDateTime } from '@/lib/format';
import type { ReportFile } from '@/types/domain';

/** C5 · Recent files (ready to download). */
export function ReportFileRow({ file, onDownload }: { file: ReportFile; onDownload: (f: ReportFile) => void }) {
  const ready = file.status === 'ready';
  return (
    <ListRow
      testID={`report-${file.id}`}
      icon={file.format === 'pdf' ? 'file-text' : file.format === 'csv' ? 'grid' : 'map'}
      title={file.name}
      subtitle={`${file.type} · ${formatDateTime(file.createdAt)}${file.sizeKb ? ` · ${file.sizeKb} KB` : ''}`}
      right={ready ? <Tag label="Listo" tone="success" /> : <ActivityIndicator color={colors.primary} accessibilityLabel="Generando" />}
      onPress={ready ? () => onDownload(file) : undefined}
      chevron={ready}
    />
  );
}
