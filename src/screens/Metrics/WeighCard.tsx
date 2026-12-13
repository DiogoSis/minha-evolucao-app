// Scale capture card (moved from the original App.tsx). Do NOT change: savingLock, canSave, scale.stop()
// when saving, and the status texts. A stable reading stays savable for the whole session; only
// unstable readings expire after 8 s.
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../ui/components/Button';
import { useScale } from '../../platform/scale/useScale';
import { isDemo } from '../../app/runtime';
import { useSampleActions } from '../../hooks/useData';
import { colors, maxScale, radius, space, type } from '../../ui/theme';
import { canSave } from '../../domain/scale/protocol';

const weight = (value: number) => value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The ref points at the card title, so screen readers can be moved to the capture. */
export const WeighCard = forwardRef<Text>(function WeighCard(_, ref) {
  const scale = useScale();
  const { openStorage, saveWeighing } = useSampleActions();
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState('');
  const [details, setDetails] = useState(false);
  const savingLock = useRef(false);
  const refresh = useCallback(async () => {
    try {
      await openStorage();
      setReady(true);
      setDbError('');
    } catch {
      setReady(false);
      setDbError('Não foi possível abrir o histórico. Tente novamente.');
    }
  }, [openStorage]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [refresh]);
  const save = async () => {
    if (savingLock.current || !ready || !canSave(scale.sample, scale.sessionId)) return;
    savingLock.current = true;
    setSaving(true);
    const captured = scale.sample;
    scale.stop('Salvando pesagem…');
    // saveWeighing announces the change, so Hoje and Evolução refresh by themselves.
    try {
      await saveWeighing(captured);
      await refresh();
      scale.stop('Pesagem salva. Seu histórico está atualizado.');
    } catch {
      Alert.alert('Não foi possível salvar', 'Inicie uma nova captura e tente novamente.');
      scale.stop();
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  };
  const fresh = scale.sample && (scale.sample.stable || now - Date.parse(scale.sample.receivedAt) <= 8000);
  const shown = fresh && scale.sample ? weight(scale.sample.weightKg) : null;
  return (
    <View style={styles.card}>
      <Text ref={ref} accessibilityRole="header" style={type.label}>
        {isDemo ? 'PESAGEM SIMULADA' : scale.sessionId ? 'CAPTURA EM ANDAMENTO' : 'BALANÇA YODA1'}
      </Text>
      <View
        accessible
        accessibilityLabel={shown ? `Peso atual ${shown} quilos` : 'Sem leitura'}
        style={styles.weightRow}
      >
        <Text maxFontSizeMultiplier={maxScale.hero} style={type.hero}>
          {shown ?? '—'}
        </Text>
        <Text style={styles.unit}>kg</Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {scale.sample && !fresh ? 'Leitura expirada. Aguarde um novo sinal da balança.' : scale.message}
      </Text>
      <Button
        title={saving ? 'Salvando…' : 'Salvar pesagem'}
        onPress={() => void save()}
        disabled={saving || !ready || !canSave(scale.sample, scale.sessionId)}
      />
      <Button
        secondary
        title={
          scale.busy
            ? 'Preparando…'
            : scale.sessionId
              ? isDemo
                ? 'Parar simulação'
                : 'Parar captura'
              : isDemo
                ? 'Simular pesagem'
                : 'Iniciar captura'
        }
        disabled={scale.busy || saving}
        onPress={() => (scale.sessionId ? scale.stop() : void scale.start())}
      />
      {dbError ? (
        <View>
          <Text accessibilityLiveRegion="polite" style={[styles.message, { marginTop: space.lg }]}>
            {dbError}
          </Text>
          <Button secondary title="Tentar novamente" onPress={() => void refresh()} />
        </View>
      ) : null}
      {scale.sample ? (
        <View style={styles.diagnostic}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: details }}
            onPress={() => setDetails(open => !open)}
            hitSlop={12}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{details ? 'Ocultar detalhes técnicos' : 'Detalhes técnicos'}</Text>
          </Pressable>
          {details ? (
            <>
              <Text style={type.label}>{isDemo ? 'PACOTE DE EXEMPLO' : 'ÚLTIMO PACOTE RECEBIDO'}</Text>
              <Text selectable style={[type.mono, { marginTop: space.sm }]}>
                {scale.sample.rawHex}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    marginTop: space.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weightRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, marginVertical: 20 },
  unit: { fontSize: 22, color: colors.inkMuted },
  message: {
    ...type.body,
    color: colors.inkSecondary,
    fontSize: 14,
    lineHeight: 22,
    minHeight: 48,
    marginBottom: space.lg,
  },
  diagnostic: { marginTop: space.lg },
  toggle: { minHeight: 40, justifyContent: 'center' },
  toggleText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
});
