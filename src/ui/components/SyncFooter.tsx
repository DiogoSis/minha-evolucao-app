import { StyleSheet, Text, View } from 'react-native';
import { useSync } from '../../hooks/useSync';
import { syncStatusText } from '../syncText';
import { type } from '../theme';
import { Button } from './Button';

/** Bottom of "Hoje": last sync and a "Sincronizar" button (demo: just the demo notice). */
export function SyncFooter({ watchConnected, now }: { watchConnected: boolean; now: Date }) {
  const sync = useSync();
  if (sync.isDemo)
    return (
      <View style={styles.footer}>
        <Text style={styles.text}>Dados de demonstração · Salvo neste celular</Text>
      </View>
    );
  if (!watchConnected) return null;
  const syncing = sync.status === 'syncing';
  return (
    <View style={styles.footer}>
      <Text accessibilityLiveRegion="polite" style={styles.text}>
        {syncStatusText(sync, 'last', now)}
      </Text>
      {sync.granted?.length ? (
        <Button
          secondary
          title={syncing ? 'Sincronizando…' : 'Sincronizar'}
          disabled={syncing}
          onPress={() => void sync.sync()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { marginTop: 30 },
  text: { ...type.small, textAlign: 'center' },
});
