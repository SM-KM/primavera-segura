import { Sheet } from '@/components/ui/Sheet';
import { ToggleRow } from '@/components/ui/ToggleRow';
import type { LayerKind } from './MapCanvas';

export const LAYER_LABELS: Record<LayerKind, string> = {
  forest: 'Bosque',
  contour: 'Curvas de nivel',
  stream: 'Arroyos',
  road: 'Caminos',
  trail: 'Senderos',
};

/** R2 · Base layers: forest, contour lines, streams, roads, trails. */
export function LayerSheet({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: LayerKind[];
  onChange: (v: LayerKind[]) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Capas del mapa" onClose={onClose}>
      {(Object.keys(LAYER_LABELS) as LayerKind[]).map((k) => (
        <ToggleRow
          key={k}
          title={LAYER_LABELS[k]}
          value={value.includes(k)}
          onValueChange={(on) => onChange(on ? [...value, k] : value.filter((x) => x !== k))}
        />
      ))}
    </Sheet>
  );
}
