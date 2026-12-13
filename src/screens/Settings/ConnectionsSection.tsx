import { Alert, Linking, Text, View } from 'react-native';
import { isDemo } from '../../app/runtime';
import type { DeviceKind } from '../../domain/types';
import { useConnections, useSampleCounts } from '../../hooks/useData';
import { useSync } from '../../hooks/useSync';
import { Button, LinkButton } from '../../ui/components/Button';
import { Card } from '../../ui/components/Layout';
import { confirmDestructive } from '../../ui/confirm';
import { DEVICE_LABELS, fmtDate } from '../../ui/format';
import { syncStatusText } from '../../ui/syncText';
import { space, type } from '../../ui/theme';
import { settingsStyles, StatusBlock } from './StatusBlock';
import type { Busy } from './types';
import { healthConnectStatus, lastWeighing, receivedText, totalOf, type HealthConnectAction } from './viewModel';

const HEALTH_CONNECT_STORE = 'market://details?id=com.google.android.apps.healthdata';
const WATCH_SOURCE = isDemo ? 'demo' : 'health_connect';

/** Scale and watch: status, connect and disconnect. Disconnecting keeps the history. */
export function ConnectionsSection({ busy, run }: Busy) {
  const conn = useConnections().data ?? { scale: false, watch: false };
  const sync = useSync();
  const connect = (kind: DeviceKind) =>
    void run(
      kind,
      () => (kind === 'scale' ? sync.connectScale() : sync.connectWatch()),
      () => Alert.alert('Não foi possível conectar', 'Tente novamente.'),
    );
  const disconnect = (kind: DeviceKind) =>
    confirmDestructive({
      title: `Desconectar ${DEVICE_LABELS[kind].toLowerCase()}?`,
      message: `Seus dados já salvos continuam no app. A ${kind === 'scale' ? 'captura' : 'sincronização'} para.`,
      confirm: 'Desconectar',
      onConfirm: () => sync.disconnect(kind),
      error: { title: 'Não foi possível desconectar', message: 'Tente novamente.' },
    });
  return (
    <>
      <Text style={[type.body, { marginBottom: space.sm }]}>
        Conecte ou desconecte quando quiser. Desconectar não apaga nada: o histórico continua visível.
      </Text>
      <Card style={{ marginTop: 0 }}>
        <ScaleStatus connected={conn.scale} busy={busy} onConnect={connect} onDisconnect={disconnect} />
        <View style={settingsStyles.divider} />
        {conn.watch ? (
          <WatchStatus onDisconnect={() => disconnect('watch')} />
        ) : (
          <WatchConnect busy={busy} onConnect={() => connect('watch')} />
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
    </>
  );
}

type ScaleProps = {
  connected: boolean;
  busy: Busy['busy'];
  onConnect: (kind: DeviceKind) => void;
  onDisconnect: (kind: DeviceKind) => void;
};

function scaleText(connected: boolean): string {
  if (!connected) return 'Desconectada. Seu histórico de peso continua salvo.';
  return isDemo
    ? 'Modo demonstração: a balança não é usada no Expo Go.'
    : 'Conectada. Para pesar, abra Métricas › Peso e toque em Iniciar captura.';
}

function ScaleStatus({ connected, busy, onConnect, onDisconnect }: ScaleProps) {
  const counts = useSampleCounts().data;
  const last = lastWeighing(counts);
  const now = new Date();
  const text = [
    scaleText(connected),
    last ? `Última pesagem: ${fmtDate(last, now)}` : 'Nenhuma pesagem salva ainda.',
  ].join('\n');
  return (
    <StatusBlock icon="scale-outline" title="Balança Yoda1" text={text}>
      {connected ? (
        <View style={{ alignItems: 'flex-start' }}>
          <LinkButton danger title="Desconectar balança" onPress={() => onDisconnect('scale')} />
        </View>
      ) : (
        <Button
          secondary
          icon="add"
          title={busy === 'scale' ? 'Conectando…' : 'Conectar balança'}
          disabled={!!busy}
          onPress={() => onConnect('scale')}
        />
      )}
    </StatusBlock>
  );
}

function WatchConnect({ busy, onConnect }: { busy: Busy['busy']; onConnect: () => void }) {
  const counts = useSampleCounts().data;
  const hasSteps = totalOf(counts, c => c.type === 'steps') > 0;
  return (
    <StatusBlock
      icon="watch-outline"
      title="Relógio (Health Connect)"
      text={
        hasSteps
          ? 'Desconectado. Seus passos já salvos continuam no app.'
          : 'Traz os passos do dia do Health Connect (Samsung Health, Google Fit e outros).'
      }
    >
      <Button
        secondary
        icon="add"
        title={busy === 'watch' ? 'Conectando…' : 'Conectar relógio'}
        disabled={!!busy}
        onPress={onConnect}
      />
    </StatusBlock>
  );
}

function WatchStatus({ onDisconnect }: { onDisconnect: () => void }) {
  const sync = useSync();
  const counts = useSampleCounts().data;
  const now = new Date();
  const status = healthConnectStatus(
    {
      isDemo,
      availability: sync.availability,
      granted: sync.granted,
      metrics: sync.metrics,
      hasWatchData: counts.some(c => c.source === WATCH_SOURCE && c.type !== 'weight'),
      lastSyncedAt: sync.lastSyncedAt,
    },
    now,
  );
  const actions: Record<HealthConnectAction, { title: string; onPress: () => void }> = {
    install: { title: 'Instalar Health Connect', onPress: () => void Linking.openURL(HEALTH_CONNECT_STORE) },
    update: { title: 'Atualizar Health Connect', onPress: () => void Linking.openURL(HEALTH_CONNECT_STORE) },
    permit: { title: 'Permitir acesso', onPress: () => void sync.requestPermissions() },
    review: { title: 'Revisar permissões', onPress: sync.openSettings },
    sync: { title: sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar', onPress: () => void sync.sync() },
  };
  const action = status.action ? actions[status.action] : null;
  return (
    <StatusBlock icon="watch-outline" title="Relógio (Health Connect)" text={status.text}>
      {action ? (
        <Button secondary title={action.title} onPress={action.onPress} disabled={sync.status === 'syncing'} />
      ) : null}
      {!isDemo && sync.availability?.available && sync.granted?.length ? (
        <LinkButton title="Abrir permissões do Health Connect" onPress={sync.openSettings} />
      ) : null}
      <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.sm }]}>
        {syncStatusText(sync, 'result', now)}
      </Text>
      <Text style={[type.label, { marginTop: space.md }]}>Recebido</Text>
      {sync.metrics.map(m => (
        <Text key={m} style={[type.small, { marginTop: space.xs }]}>
          {receivedText(m, counts, WATCH_SOURCE, now)}
        </Text>
      ))}
      <View style={{ alignItems: 'flex-start', marginTop: space.sm }}>
        <LinkButton danger title="Desconectar relógio" onPress={onDisconnect} />
      </View>
    </StatusBlock>
  );
}
