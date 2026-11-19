import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

export interface PromptSheetProps {
  visible: boolean;
  title: string;
  label: string;
  confirmLabel: string;
  placeholder?: string;
  minLength?: number;
  error?: string;
  loading?: boolean;
  onConfirm: (value: string) => void;
  onClose: () => void;
  danger?: boolean;
}

/** Sheet with one text input + confirm (archive reason, new timeline event…). The form remounts on each open. */
export function PromptSheet({ visible, title, onClose, ...form }: PromptSheetProps) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {visible ? <PromptForm {...form} /> : null}
    </Sheet>
  );
}

function PromptForm({ label, confirmLabel, placeholder, minLength = 1, error, loading, onConfirm, danger }: Omit<PromptSheetProps, 'visible' | 'title' | 'onClose'>) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const tooShort = value.trim().length < minLength;
  return (
    <View style={styles.body}>
      <TextField
        label={label}
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        multiline
        error={error ?? (touched && tooShort ? `Escribe al menos ${minLength} caracteres.` : undefined)}
      />
      <Button
        label={confirmLabel}
        variant={danger ? 'danger' : 'primary'}
        loading={loading}
        onPress={() => {
          setTouched(true);
          if (!tooShort) onConfirm(value.trim());
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ body: { gap: spacing.md } });
