import { useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { BleManager, ScanMode, State } from 'react-native-ble-plx';
import { toByteArray } from 'base64-js';
import { randomUUID } from 'expo-crypto';
import { mergeSample, parseC0, type Sample, SCALE_ADDRESS } from '../../domain/scale/protocol';
export function useBleScale() {
  const manager = useRef<BleManager | null>(null);
  const active = useRef<string | null>(null);
  const starting = useRef(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sample, setSample] = useState<Sample | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Suba na balança após iniciar a captura.');
  const stop = (text = 'Captura encerrada. Inicie outra para pesar novamente.') => {
    active.current = null;
    setSessionId(null);
    setSample(null);
    manager.current?.stopDeviceScan();
    setMessage(text);
  };
  useEffect(() => {
    const ble = new BleManager();
    manager.current = ble;
    const power = ble.onStateChange(state => {
      if (active.current && state !== State.PoweredOn) stop('Bluetooth desligado ou indisponível.');
    }, true);
    const lifecycle = AppState.addEventListener('change', state => {
      if (state !== 'active') stop('Captura pausada. Inicie novamente ao voltar.');
    });
    return () => {
      active.current = null;
      lifecycle.remove();
      power.remove();
      ble.destroy();
      manager.current = null;
    };
  }, []);
  useEffect(() => {
    if (!sessionId) return;
    const timer = setTimeout(() => stop('Tempo de captura encerrado. Aproxime a balança e tente novamente.'), 90000);
    return () => clearTimeout(timer);
  }, [sessionId]);
  const start = async () => {
    if (starting.current || active.current) return;
    starting.current = true;
    setBusy(true);
    setSample(null);
    try {
      if (Platform.OS !== 'android') throw new Error('Esta versão foi preparada para Android.');
      const permissions =
        Number(Platform.Version) >= 31
          ? [
              PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
              PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
              PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
              PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            ]
          : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
      const results = await PermissionsAndroid.requestMultiple(permissions);
      if (permissions.some(p => results[p] !== PermissionsAndroid.RESULTS.GRANTED))
        throw new Error(
          'Permissão negada. Libere Dispositivos próximos e Localização nas configurações do aplicativo.',
        );
      if (!manager.current || AppState.currentState !== 'active') return;
      if ((await manager.current.state()) !== State.PoweredOn) throw new Error('Ligue o Bluetooth e inicie novamente.');
      const id = randomUUID();
      active.current = id;
      setSessionId(id);
      setMessage('Procurando sua Yoda1… Suba na balança e aguarde estabilizar.');
      manager.current.startDeviceScan(
        null,
        { scanMode: ScanMode.LowLatency, allowDuplicates: true },
        (error, device) => {
          if (active.current !== id) return;
          if (error) {
            stop(`Falha no Bluetooth: ${error.message}`);
            return;
          }
          if (!device?.manufacturerData) return;
          try {
            const parsed = parseC0(toByteArray(device.manufacturerData));
            if (!parsed || parsed.embeddedAddress !== SCALE_ADDRESS) return;
            const next: Sample = {
              ...parsed,
              source: 'bluetooth',
              deviceId: device.id,
              receivedAt: new Date().toISOString(),
              sessionId: id,
            };
            setSample(prev => {
              const merged = mergeSample(prev, next);
              setMessage(
                merged.stable
                  ? 'Peso estável. Confira o visor e salve sua pesagem.'
                  : 'Medindo… Aguarde o peso estabilizar.',
              );
              return merged;
            });
          } catch {
            /* Ignore advertisements with invalid Base64 or an unknown format. */
          }
        },
      );
    } catch (error) {
      stop(error instanceof Error ? error.message : 'Não foi possível iniciar a captura.');
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };
  return { sessionId, sample, busy, message, start, stop };
}
