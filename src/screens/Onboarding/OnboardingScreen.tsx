// First use: what the person will use (scale, watch or both), then an optional profile.
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LinkButton, type IconName } from '../../ui/components/Button';
import { DemoBanner, ScreenHeader, screenStyles } from '../../ui/components/Layout';
import { ProfileForm, draftIsEmpty, readDraft, type ProfileDraft } from '../../ui/components/ProfileForm';
import { colors, radius, space, touch, type } from '../../ui/theme';
import type { Connections } from '../../domain/types';
import { useConnections, useProfile } from '../../hooks/useData';
import { useSync } from '../../hooks/useSync';

type Choice = 'scale' | 'watch' | 'both';
const CHOICES: { value: Choice; icon: IconName; title: string; text: string }[] = [
  { value: 'scale', icon: 'scale-outline', title: 'Balança', text: 'Peso pela balança Yoda1, via Bluetooth.' },
  { value: 'watch', icon: 'watch-outline', title: 'Relógio', text: 'Passos do dia, lidos do Health Connect.' },
  { value: 'both', icon: 'apps-outline', title: 'Os dois', text: 'Peso e passos juntos na sua evolução.' },
];
const toConnections = (c: Choice): Connections => ({ scale: c !== 'watch', watch: c !== 'scale' });

export function OnboardingScreen() {
  const connections = useConnections();
  const profile = useProfile();
  const sync = useSync();
  const [step, setStep] = useState<'devices' | 'profile'>('devices');
  const [choice, setChoice] = useState<Choice | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>({ height: '', birth: '', sex: null });
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const start = async (withProfile: boolean) => {
    if (!choice || saving) return;
    setTried(true);
    const { profile: parsed, errors } = readDraft(draft);
    if (withProfile && (errors.height || errors.birth)) return;
    setSaving(true);
    const chosen = toConnections(choice);
    try {
      if (withProfile && !draftIsEmpty(draft)) await profile.save(parsed);
      // Saving the choice ends the onboarding (App switches to the tabs); the connect calls carry on from there.
      await connections.save(chosen);
    } catch {
      setSaving(false);
      Alert.alert('Não foi possível salvar', 'Tente novamente.');
      return;
    }
    if (chosen.scale) void sync.connectScale().catch(() => {});
    if (chosen.watch) void sync.connectWatch().catch(() => {});
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={screenStyles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={screenStyles.content}>
        {step === 'devices' ? (
          <>
            <ScreenHeader
              eyebrow="BEM-VINDO"
              title="O que você vai usar?"
              subtitle="Escolha de onde vêm seus dados. Dá para mudar quando quiser em Ajustes, sem perder nada."
            />
            <DemoBanner />
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Aparelhos"
              style={{ marginTop: space.xl, gap: space.md }}
            >
              {CHOICES.map(c => {
                const selected = choice === c.value;
                return (
                  <Pressable
                    key={c.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${c.title}. ${c.text}`}
                    onPress={() => setChoice(c.value)}
                    style={[styles.option, selected && styles.optionActive]}
                  >
                    <Ionicons name={c.icon} size={26} color={selected ? colors.primary : colors.ink} />
                    <View style={{ flex: 1 }}>
                      <Text style={type.h3}>{c.title}</Text>
                      <Text style={[type.small, { marginTop: 2 }]}>{c.text}</Text>
                    </View>
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={22}
                      color={selected ? colors.primary : colors.inkMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
            <Button title="Continuar" disabled={!choice} onPress={() => setStep('profile')} />
          </>
        ) : (
          <>
            <ScreenHeader
              eyebrow="OPCIONAL"
              title="Seu perfil"
              subtitle="Com altura, idade e sexo o app mostra IMC, faixa de peso saudável, estimativas de composição e a distância dos passos."
            />
            <ProfileForm value={draft} onChange={setDraft} showErrors={tried} />
            <Button title={saving ? 'Salvando…' : 'Começar'} disabled={saving} onPress={() => void start(true)} />
            <View style={styles.links}>
              <LinkButton title="Voltar" onPress={() => setStep('devices')} />
              <LinkButton
                title="Pular"
                accessibilityLabel="Pular o perfil e começar"
                onPress={() => void start(false)}
              />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.min,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionActive: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.towardBg },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg },
});
