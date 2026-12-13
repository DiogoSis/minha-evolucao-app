import { Text, View } from 'react-native';
import { missingText } from '../../domain/body';
import type { Profile } from '../../domain/types';
import { colors, space, type } from '../../ui/theme';
import { settingsStyles } from './StatusBlock';
import { referenceRows } from './viewModel';

export function ReferencesSection({ profile, lastKg }: { profile: Profile; lastKg: number | null }) {
  const rows = referenceRows(profile, lastKg);
  const shown = rows.filter(r => r.value != null && !r.missing.length);
  const missing = [...new Set(rows.flatMap(r => r.missing))];
  return (
    <>
      {shown.map(r => (
        <View
          key={r.key}
          style={settingsStyles.row}
          accessible
          accessibilityLabel={`${r.label}, referência: ${r.value}. ${r.note}`}
        >
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { color: colors.ink }]}>{r.label}</Text>
            <Text style={type.small}>{`Referência · ${r.note}`}</Text>
          </View>
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{r.value}</Text>
        </View>
      ))}
      {missing.length ? <Text style={[type.small, { marginTop: space.sm }]}>{missingText(missing)}</Text> : null}
      {shown.length ? (
        <Text style={[type.small, { marginTop: space.sm }]}>
          Valores de referência por fórmula, não são metas nem diagnóstico.
        </Text>
      ) : null}
    </>
  );
}
