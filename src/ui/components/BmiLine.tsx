import { Text, View } from 'react-native';
import { LinkButton } from './Button';
import { fmtBmi } from '../format';
import { space, type } from '../theme';
import { classifyBmi, MINOR_NOTICE, missingText } from '../../domain/body';
import type { Profile } from '../../domain/types';

/** "IMC 24,3 · Peso normal" for one weight. Without height: a short notice and a link to the profile. */
export function BmiLine({
  kg,
  profile,
  at,
  prefix = 'IMC',
  onOpenProfile,
}: {
  kg: number | null | undefined;
  profile: Profile;
  at?: Date;
  prefix?: string;
  onOpenProfile?: () => void;
}) {
  if (kg == null) return null;
  const result = classifyBmi(kg, profile, at);
  if (!result)
    return (
      <View style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
        <Text style={type.small}>{missingText(['height'])}</Text>
        {onOpenProfile ? <LinkButton title="Informar altura" onPress={onOpenProfile} /> : null}
      </View>
    );
  return (
    <View style={{ marginTop: space.sm }}>
      <Text style={type.body}>{`${prefix} ${fmtBmi(result.value)}${result.adult ? ` · ${result.label}` : ''}`}</Text>
      {result.adult ? null : <Text style={type.small}>{MINOR_NOTICE}</Text>}
    </View>
  );
}
