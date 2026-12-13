import { Alert } from 'react-native';

type Destructive = {
  title: string;
  message: string;
  /** Label of the destructive button ("Excluir", "Remover"…). */
  confirm: string;
  onConfirm: () => Promise<void>;
  /** Alert shown when onConfirm fails. */
  error: { title: string; message: string };
};

/** "Cancelar" / destructive confirmation; a failure of the action shows its own alert. */
export function confirmDestructive({ title, message, confirm, onConfirm, error }: Destructive): void {
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    {
      text: confirm,
      style: 'destructive',
      onPress: async () => {
        try {
          await onConfirm();
        } catch {
          Alert.alert(error.title, error.message);
        }
      },
    },
  ]);
}
