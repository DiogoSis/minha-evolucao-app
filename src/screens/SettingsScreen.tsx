import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Button, LinkButton, type IconName } from '../components/Button';
import { Card, ScreenHeader, SectionHeader, screenStyles, DemoBanner } from '../components/Layout';
import { ProfileForm, draftAge, draftFromProfile, readDraft, type ProfileDraft } from '../components/ProfileForm';
import { fmtDate, fmtDayMonth, fmtWeight, num, originLabel } from '../format';
import { ageAt, bsaMosteller, idealWeightDevine, maxHrTanaka, missingFor, missingText, strideM } from '../health/body';
import { shareBackup, shareCsv } from '../health/shareExport';
import type { DeviceKind, MetricType, Profile } from '../health/types';
import { useConnections, useDailySummary, useGoals, useProfile, useSampleCounts, useSync } from '../health/useHealth';
import type { GoalMetric } from '../health/view';
import { useAppNavigation, type SettingsSection, type TabParams } from '../navigation';
import { isDemo } from '../runtime';
import { colors, space, touch, type } from '../theme';
import { DEVICE_LABELS, formatterFor, TYPE_LABELS } from './shared';

const HEALTH_CONNECT_STORE = 'market://details?id=com.google.android.apps.healthdata';
const EXPORT_TYPES: MetricType[] = ['weight', 'steps'];
const DIRECTION: Record<string, string> = { down: 'diminuir para', up: 'aumentar para', keep: 'manter' };

function Status({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.source}>
      <View style={styles.sourceHead} accessible accessibilityLabel={`${title}. ${text}`}>
        <Ionicons name={icon} size={22} color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Text style={type.h3}>{title}</Text>
          <Text style={[type.small, { marginTop: 2 }]}>{text}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** Reference values from the saved profile (and the last weighing). Each one shows only when its fields exist. */
function References({ profile, lastKg }: { profile: Profile; lastKg: number | null }) {
  const cm = profile.heightCm,
    age = profile.birthDate ? ageAt(profile.birthDate, new Date()) : null;
  const rows: {
    key: string;
    label: string;
    value: string | null;
    missing: ReturnType<typeof missingFor>;
    note: string;
  }[] = [
    {
      key: 'ideal',
      label: 'Peso ideal (Devine)',
      missing: missingFor('ideal_weight', profile),
      note: 'Fórmula antiga, usada em doses de remédios.',
      value: cm != null && profile.sex ? fmtWeight(idealWeightDevine(cm, profile.sex)) : null,
    },
    {
      key: 'bsa',
      label: 'Superfície corporal (Mosteller)',
      missing: missingFor('bsa', profile),
      note: 'Com a última pesagem.',
      value: cm != null && lastKg != null ? `${num(bsaMosteller(lastKg, cm), 2)} m²` : null,
    },
    {
      key: 'maxhr',
      label: 'FC máxima (Tanaka)',
      missing: missingFor('max_hr', profile),
      note: '208 − 0,7 × idade.',
      value: age != null ? `${num(Math.round(maxHrTanaka(age)))} bpm` : null,
    },
    {
      key: 'stride',
      label: 'Passada estimada',
      missing: missingFor('distance', profile),
      note: 'Usada para a distância dos passos.',
      value: (() => {
        const s = cm != null ? strideM(cm, profile.sex) : null;
        return s != null ? `${num(s, 2)} m` : null;
      })(),
    },
  ];
  const shown = rows.filter(r => r.value != null && !r.missing.length);
  const missing = [...new Set(rows.filter(r => r.missing.length).flatMap(r => r.missing))];
  return (
    <>
      {shown.map(r => (
        <View
          key={r.key}
          style={styles.row}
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

export function SettingsScreen({ route }: BottomTabScreenProps<TabParams, 'Settings'>) {
  const nav = useAppNavigation();
  const sync = useSync();
  const counts = useSampleCounts();
  const connections = useConnections();
  const profile = useProfile();
  const summary = useDailySummary();
  const { data: goals } = useGoals();
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile.data));
  const [dirty, setDirty] = useState(false);
  const [tried, setTried] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<SettingsSection, number>>>({});
  const now = new Date();
  const conn = connections.data ?? { scale: false, watch: false };

  useEffect(() => {
    const section = route.params?.section;
    if (!section) return;
    const timer = setTimeout(
      () => scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[section] ?? 0) - space.lg), animated: true }),
      300,
    );
    return () => clearTimeout(timer);
  }, [route.params?.section, route.params?.request]);
  // Follow the saved profile until the person starts typing.
  useEffect(() => {
    if (!dirty) setDraft(draftFromProfile(profile.data));
  }, [profile.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const mark = (section: SettingsSection) => ({
    onLayout: (e: { nativeEvent: { layout: { y: number } } }) => {
      offsets.current[section] = e.nativeEvent.layout.y;
    },
  });

  const byType = (type: MetricType, source?: string) =>
    counts.data.filter(c => c.type === type && (!source || c.source === source));
  const total = (type: MetricType) => byType(type).reduce((sum, c) => sum + c.count, 0);
  const lastWeigh = byType('weight')
    .filter(c => c.source === 'scale' || c.source === 'demo')
    .map(c => c.lastAt)
    .sort()
    .at(-1);
  const watchSource = isDemo ? 'demo' : 'health_connect';
  const fromWatch = counts.data.filter(c => c.source === watchSource && c.type !== 'weight');
  const demoCount = counts.data.filter(c => c.source === 'demo').reduce((sum, c) => sum + c.count, 0);
  const missing = sync.granted ? sync.metrics.filter(m => !sync.granted!.includes(m)) : [];
  const age = draftAge(draft);

  // Health Connect status, from the table in docs/ux-spec.md §5.4.
  let hcText: string,
    hcAction: { title: string; onPress: () => void } | null = null;
  const syncAction = {
    title: sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar',
    onPress: () => void sync.sync(),
  };
  if (isDemo) hcText = 'Indisponível no Expo Go. Usando dados de demonstração.';
  else if (!sync.availability) hcText = 'Verificando…';
  else if (!sync.availability.available) {
    hcText =
      sync.availability.reason === 'not_installed'
        ? 'Health Connect não encontrado neste celular.'
        : sync.availability.message;
    if (sync.availability.reason === 'not_installed' || sync.availability.reason === 'update_required')
      hcAction = {
        title: sync.availability.reason === 'not_installed' ? 'Instalar Health Connect' : 'Atualizar Health Connect',
        onPress: () => void Linking.openURL(HEALTH_CONNECT_STORE),
      };
  } else if (!sync.granted?.length) {
    hcText = 'Sem permissão de leitura ainda.';
    hcAction = { title: 'Permitir acesso', onPress: () => void sync.requestPermissions() };
  } else if (missing.length) {
    hcText = `Acesso parcial: falta ${missing.map(m => TYPE_LABELS[m]).join(', ')}.`;
    hcAction = { title: 'Revisar permissões', onPress: sync.openSettings };
  } else if (!fromWatch.length) {
    hcText = 'Conectado, mas nenhum dado chegou ainda. Confira se o app do relógio grava passos no Health Connect.';
    hcAction = syncAction;
  } else {
    hcText = `Conectado · Última sincronização: ${sync.lastSyncedAt ? fmtDate(sync.lastSyncedAt, now) : 'ainda não'}`;
    hcAction = syncAction;
  }

  const run = async (key: string, task: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await task();
    } catch (error) {
      const unavailable = error instanceof Error && /compartilhamento/i.test(error.message);
      Alert.alert(
        'Não foi possível exportar',
        unavailable ? 'Compartilhamento indisponível neste celular.' : 'Tente novamente.',
      );
    } finally {
      setBusy(null);
    }
  };
  const connect = async (kind: DeviceKind) => {
    if (busy) return;
    setBusy(kind);
    try {
      await (kind === 'scale' ? sync.connectScale() : sync.connectWatch());
    } catch {
      Alert.alert('Não foi possível conectar', 'Tente novamente.');
    } finally {
      setBusy(null);
    }
  };
  const disconnect = (kind: DeviceKind) =>
    Alert.alert(
      `Desconectar ${DEVICE_LABELS[kind].toLowerCase()}?`,
      `Seus dados já salvos continuam no app. A ${kind === 'scale' ? 'captura' : 'sincronização'} para.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: async () => {
            try {
              await sync.disconnect(kind);
            } catch {
              Alert.alert('Não foi possível desconectar', 'Tente novamente.');
            }
          },
        },
      ],
    );
  const saveProfile = async () => {
    setTried(true);
    const { profile: parsed, errors } = readDraft(draft);
    if (errors.height || errors.birth || busy) return;
    setBusy('profile');
    try {
      await profile.save(parsed);
      setDirty(false);
      setTried(false);
      setProfileMsg('Perfil salvo. As estimativas foram recalculadas.');
    } catch {
      Alert.alert('Não foi possível salvar o perfil', 'Tente novamente.');
    } finally {
      setBusy(null);
    }
  };
  const clearDemo = () =>
    Alert.alert(
      'Apagar dados de demonstração?',
      'Só os registros simulados saem. Pesagens reais e dados do relógio continuam salvos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            try {
              const removed = await sync.clearDemoData();
              Alert.alert('Pronto', `${removed.toLocaleString('pt-BR')} registros simulados foram apagados.`);
            } catch {
              Alert.alert('Não foi possível apagar', 'Tente novamente em instantes.');
            }
          },
        },
      ],
    );

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Ajustes" subtitle="Seu perfil, de onde vêm seus dados e o que fazer com eles." />
        <DemoBanner />

        <View {...mark('profile')}>
          <SectionHeader title="Perfil" />
        </View>
        <Text style={type.body}>
          Opcional. Com altura, idade e sexo o app calcula IMC, estimativas de composição e a distância dos passos.
        </Text>
        <ProfileForm
          value={draft}
          onChange={d => {
            setDraft(d);
            setDirty(true);
            setProfileMsg('');
          }}
          showErrors={tried}
        />
        <Text style={[type.small, { marginTop: space.sm }]}>
          {age != null ? `Idade: ${age} anos` : 'Idade: informe a data de nascimento.'}
        </Text>
        <Button
          title={busy === 'profile' ? 'Salvando…' : 'Salvar perfil'}
          disabled={!!busy || !dirty}
          onPress={() => void saveProfile()}
        />
        <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.xs, minHeight: 20 }]}>
          {profileMsg}
        </Text>

        <SectionHeader title="Referências" />
        <References profile={profile.data} lastKg={summary.data?.weight?.value ?? null} />

        <View {...mark('connections')}>
          <SectionHeader title="Conexões" />
        </View>
        <Text style={[type.body, { marginBottom: space.sm }]}>
          Conecte ou desconecte quando quiser. Desconectar não apaga nada: o histórico continua visível.
        </Text>
        <Card style={{ marginTop: 0 }}>
          <Status
            icon="scale-outline"
            title="Balança Yoda1"
            text={[
              conn.scale
                ? isDemo
                  ? 'Modo demonstração: a balança não é usada no Expo Go.'
                  : 'Conectada. Para pesar, abra Métricas › Peso e toque em Iniciar captura.'
                : 'Desconectada. Seu histórico de peso continua salvo.',
              lastWeigh ? `Última pesagem: ${fmtDate(lastWeigh, now)}` : 'Nenhuma pesagem salva ainda.',
            ].join('\n')}
          >
            {conn.scale ? (
              <View style={{ alignItems: 'flex-start' }}>
                <LinkButton danger title="Desconectar balança" onPress={() => disconnect('scale')} />
              </View>
            ) : (
              <Button
                secondary
                icon="add"
                title={busy === 'scale' ? 'Conectando…' : 'Conectar balança'}
                disabled={!!busy}
                onPress={() => void connect('scale')}
              />
            )}
          </Status>
          <View style={styles.divider} />
          {conn.watch ? (
            <Status icon="watch-outline" title="Relógio (Health Connect)" text={hcText}>
              {hcAction ? (
                <Button
                  secondary
                  title={hcAction.title}
                  onPress={hcAction.onPress}
                  disabled={sync.status === 'syncing'}
                />
              ) : null}
              {!isDemo && sync.availability?.available && sync.granted?.length ? (
                <LinkButton title="Abrir permissões do Health Connect" onPress={sync.openSettings} />
              ) : null}
              <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.sm }]}>
                {sync.status === 'syncing'
                  ? 'Sincronizando com o Health Connect…'
                  : sync.status === 'error'
                    ? (sync.error ?? 'Não foi possível sincronizar. Tente novamente.')
                    : sync.status === 'success' && sync.imported != null
                      ? sync.imported
                        ? `Tudo em dia: ${sync.imported.toLocaleString('pt-BR')} registros novos ou atualizados.`
                        : 'Tudo em dia. Nada novo desde a última vez.'
                      : ''}
              </Text>
              <Text style={[type.label, { marginTop: space.md }]}>Recebido</Text>
              {sync.metrics.map(m => {
                const row = byType(m, watchSource).sort((a, b) => b.lastAt.localeCompare(a.lastAt))[0];
                return (
                  <Text key={m} style={[type.small, { marginTop: space.xs }]}>
                    {row
                      ? `${TYPE_LABELS[m]} · ${row.origin && row.origin !== 'demo' ? `${originLabel(row.source, row.origin)} · ` : ''}último ${fmtDate(row.lastAt, now)}`
                      : `${TYPE_LABELS[m]} · nada recebido`}
                  </Text>
                );
              })}
              <View style={{ alignItems: 'flex-start', marginTop: space.sm }}>
                <LinkButton danger title="Desconectar relógio" onPress={() => disconnect('watch')} />
              </View>
            </Status>
          ) : (
            <Status
              icon="watch-outline"
              title="Relógio (Health Connect)"
              text={
                total('steps')
                  ? 'Desconectado. Seus passos já salvos continuam no app.'
                  : 'Traz os passos do dia do Health Connect (Samsung Health, Google Fit e outros).'
              }
            >
              <Button
                secondary
                icon="add"
                title={busy === 'watch' ? 'Conectando…' : 'Conectar relógio'}
                disabled={!!busy}
                onPress={() => void connect('watch')}
              />
            </Status>
          )}
        </Card>
        {!isDemo ? (
          <View style={{ marginTop: space.md, alignItems: 'flex-start' }}>
            <Text style={type.small}>
              O app agora lê só passos. Se você deu acesso a batimentos ou sono numa versão anterior, pode remover essas
              permissões no Health Connect.
            </Text>
            <LinkButton title="Abrir permissões do Health Connect" onPress={sync.openSettings} />
          </View>
        ) : null}

        <View {...mark('goals')}>
          <SectionHeader title="Metas" />
        </View>
        {goals.length ? (
          goals.map(goal => {
            const fmt = formatterFor(goal.type);
            const text = `${TYPE_LABELS[goal.type]} · ${DIRECTION[goal.direction]} ${fmt(goal.target)}${goal.deadline ? ` · até ${fmtDayMonth(goal.deadline)}` : ''}`;
            return (
              <Pressable
                key={goal.id}
                accessibilityRole="button"
                accessibilityLabel={`${text}. Editar meta`}
                style={styles.row}
                onPress={() => nav.navigate('GoalForm', { metric: goal.type as GoalMetric })}
              >
                <Text style={[type.body, { flex: 1, color: colors.ink }]}>{text}</Text>
                <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
              </Pressable>
            );
          })
        ) : (
          <Text style={type.body}>Nenhuma meta ainda. Uma meta ajuda a ver o caminho, sem pressa.</Text>
        )}
        <Button secondary icon="add" title="Nova meta" onPress={() => nav.navigate('GoalForm')} />

        <View {...mark('export')}>
          <SectionHeader title="Exportar" />
        </View>
        <Text style={[type.body, { marginBottom: space.sm }]}>
          Leve seus dados para uma planilha ou guarde uma cópia.
        </Text>
        {EXPORT_TYPES.map(t => {
          const n = total(t);
          return (
            <View key={t} style={styles.row}>
              <Text
                style={[type.body, { flex: 1, color: colors.ink }]}
              >{`${TYPE_LABELS[t]} · ${n ? `${n.toLocaleString('pt-BR')} registros` : 'Sem registros'}`}</Text>
              <View style={{ minWidth: 112 }}>
                <Button
                  secondary
                  title={busy === t ? 'Gerando…' : 'CSV'}
                  disabled={!n || !!busy}
                  accessibilityHint={`Exporta ${TYPE_LABELS[t].toLowerCase()} em planilha`}
                  onPress={() => void run(t, () => shareCsv(t))}
                />
              </View>
            </View>
          );
        })}
        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { color: colors.ink }]}>Backup completo (JSON)</Text>
            <Text style={type.small}>
              Todas as métricas, metas, conexões e perfil, para guardar ou restaurar depois.
            </Text>
          </View>
        </View>
        <Button
          title={busy === 'backup' ? 'Gerando…' : 'Exportar backup'}
          disabled={!!busy || !counts.data.length}
          onPress={() => void run('backup', shareBackup)}
        />

        {demoCount ? (
          <>
            <SectionHeader title="Dados de demonstração" />
            <Text
              style={type.body}
            >{`${demoCount.toLocaleString('pt-BR')} registros simulados.${isDemo ? ' No modo demonstração eles voltam na próxima vez que você abrir o app.' : ''}`}</Text>
            <Button secondary title="Apagar dados de demonstração" onPress={clearDemo} />
          </>
        ) : null}

        <SectionHeader title="Privacidade" />
        <Text style={type.body}>Seus dados e seu perfil ficam só neste celular. Nada é enviado para a internet.</Text>
        <View style={{ alignItems: 'flex-start' }}>
          <LinkButton title="Como seus dados são usados" onPress={() => nav.navigate('Privacy')} />
        </View>
        <Text style={screenStyles.footer}>{`Minha evolução · versão ${Constants.expoConfig?.version ?? '—'}`}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  source: { paddingVertical: space.xs },
  sourceHead: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.min,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
});
