import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Segmented } from './Segmented';
import { colors, radius, space, touch, type } from '../theme';
import {
  ageAt,
  formatBirthDate,
  maskBirthDate,
  parseBirthDate,
  parseHeightCm,
  validateBirthDate,
  validateHeight,
} from '../../domain/body';
import type { Profile, Sex } from '../../domain/types';

/** What is being typed; turned into a Profile only on save. */
export type ProfileDraft = { height: string; birth: string; sex: Sex | null };

export const draftFromProfile = (p: Profile): ProfileDraft => ({
  height: p.heightCm != null ? p.heightCm.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '',
  birth: p.birthDate ? formatBirthDate(p.birthDate) : '',
  sex: p.sex,
});
export const draftIsEmpty = (d: ProfileDraft) => !d.height.trim() && !d.birth.trim() && d.sex == null;

/** Parsed profile + pt-BR errors per field (empty fields are allowed: everything is optional). */
export function readDraft(d: ProfileDraft): { profile: Profile; errors: { height?: string; birth?: string } } {
  const errors: { height?: string; birth?: string } = {};
  let heightCm: number | null = null,
    birthDate: string | null = null;
  if (d.height.trim()) {
    heightCm = parseHeightCm(d.height);
    const e = heightCm == null ? 'Altura inválida. Ex.: 175' : validateHeight(heightCm);
    if (e) errors.height = e;
  }
  if (d.birth.trim()) {
    birthDate = parseBirthDate(d.birth);
    const e = birthDate == null ? 'Data inválida. Use DD/MM/AAAA.' : validateBirthDate(birthDate);
    if (e) errors.birth = e;
  }
  return { profile: { heightCm, birthDate, sex: d.sex }, errors };
}

/** Age today from the typed date, or null while it is incomplete/invalid. */
export function draftAge(d: ProfileDraft): number | null {
  const iso = parseBirthDate(d.birth);
  return iso && !validateBirthDate(iso) ? ageAt(iso, new Date()) : null;
}

const SEX_OPTIONS: { value: Sex | null; label: string }[] = [
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Feminino' },
  { value: null, label: 'Prefiro não informar' },
];

/** Height, birth date (DD/MM/AAAA) and sex. Controlled; errors show only when `showErrors`. */
export function ProfileForm({
  value,
  onChange,
  showErrors = false,
}: {
  value: ProfileDraft;
  onChange: (d: ProfileDraft) => void;
  showErrors?: boolean;
}) {
  const { errors } = readDraft(value);
  return (
    <View>
      <Text nativeID="heightLabel" style={[type.label, styles.field]}>
        Altura
      </Text>
      <View style={styles.inputs}>
        <TextInput
          accessibilityLabel="Altura em centímetros"
          accessibilityLabelledBy="heightLabel"
          style={[styles.input, { flex: 1 }]}
          keyboardType="decimal-pad"
          value={value.height}
          onChangeText={height => onChange({ ...value, height })}
          placeholder="175"
          placeholderTextColor={colors.inkMuted}
        />
        <Text style={type.body}>cm</Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={[type.small, styles.error]}>
        {showErrors && errors.height ? errors.height : ''}
      </Text>

      <Text style={[type.label, styles.field]}>Data de nascimento</Text>
      <TextInput
        accessibilityLabel="Data de nascimento, dia, mês e ano"
        style={styles.input}
        keyboardType="number-pad"
        maxLength={10}
        value={value.birth}
        onChangeText={text => onChange({ ...value, birth: maskBirthDate(text) })}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.inkMuted}
      />
      <Text accessibilityLiveRegion="polite" style={[type.small, styles.error]}>
        {showErrors && errors.birth ? errors.birth : ''}
      </Text>

      <Text style={[type.label, styles.field]}>Sexo</Text>
      <Segmented label="Sexo" value={value.sex} onChange={sex => onChange({ ...value, sex })} options={SEX_OPTIONS} />
      <Text style={[type.small, { marginTop: space.sm }]}>
        Usado só nas fórmulas de estimativa (TMB, % de gordura, massa magra). Tudo é opcional e fica neste celular.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.lg, marginBottom: space.sm },
  inputs: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    minHeight: touch.min,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontSize: 17,
    color: colors.ink,
  },
  error: { marginTop: space.xs, minHeight: 20 },
});
