// Decisions of the Evolução screen. Pure (tested in Node).

export type EvolutionEmpty = { text: string; action: 'connect' | 'weigh' | 'sync' };

/** First-use empty state: connect something, weigh for the first time, or wait for the watch's first sync. */
export function evolutionEmpty(scaleConnected: boolean, watchConnected: boolean): EvolutionEmpty {
  if (!scaleConnected && !watchConnected)
    return { text: 'Conecte a balança, o relógio ou os dois para começar a acompanhar.', action: 'connect' };
  if (scaleConnected)
    return {
      text: watchConnected
        ? 'Faça a primeira pesagem. Os passos chegam do relógio na próxima sincronização.'
        : 'Faça a primeira pesagem para ver sua evolução.',
      action: 'weigh',
    };
  return {
    text: 'Os passos do relógio aparecem aqui depois da primeira sincronização com o Health Connect.',
    action: 'sync',
  };
}
