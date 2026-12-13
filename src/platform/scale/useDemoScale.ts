import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { mergeSample, parseC0, type Sample } from '../../domain/scale/protocol';

const reference = Uint8Array.of(0xc0, 0x35, 0x1c, 0xd9, 0x13, 0x88, 0, 0, 0x25, 0x50, 0xe4, 0x52, 0x70, 0xe3, 0xba);

export function useDemoScale() {
  const active = useRef<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sample, setSample] = useState<Sample | null>(null);
  const [message, setMessage] = useState('Toque em Simular pesagem para testar com 73,85 kg.');
  const stop = (text = 'Simulação encerrada. Você pode iniciar outra pesagem.') => {
    active.current = null;
    setSessionId(null);
    setSample(null);
    setMessage(text);
  };
  const start = async () => {
    if (active.current) return;
    const id = randomUUID();
    active.current = id;
    setSessionId(id);
    setSample(null);
    setMessage('Simulando a leitura… Aguarde estabilizar.');
  };
  useEffect(() => {
    if (!sessionId) return;
    const began = Date.now();
    const emit = () => {
      if (active.current !== sessionId) return;
      const elapsed = Date.now() - began;
      if (elapsed >= 90000) {
        stop('Simulação encerrada. Toque em Simular pesagem para reiniciar.');
        return;
      }
      const stable = elapsed >= 2000;
      const bytes = reference.slice();
      bytes[8] = stable ? 0x25 : 0x24;
      const parsed = parseC0(bytes)!;
      setSample(prev =>
        mergeSample(prev, {
          ...parsed,
          source: 'demo',
          deviceId: 'demo-yoda1',
          sessionId,
          receivedAt: new Date().toISOString(),
        }),
      );
      setMessage(
        stable ? 'Peso simulado estável. Salve para testar o histórico.' : 'Simulando a leitura… Aguarde estabilizar.',
      );
    };
    emit();
    const timer = setInterval(emit, 1000);
    return () => clearInterval(timer);
  }, [sessionId]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') stop('Simulação pausada. Inicie novamente ao voltar.');
    });
    return () => {
      active.current = null;
      subscription.remove();
    };
  }, []);
  return { sessionId, sample, busy: false, message, start, stop };
}
