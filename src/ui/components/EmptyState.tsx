import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { colors, type } from '../theme';

export type EmptyStateProps = {
  title: string;
  text: string;
  action?: { title: string; onPress: () => void };
  tone?: 'neutral' | 'error';
};

export function EmptyState({ title, text, action, tone = 'neutral' }: EmptyStateProps) {
  return (
    <View style={styles.root}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text
        accessibilityLiveRegion={tone === 'error' ? 'polite' : 'none'}
        style={[type.body, tone === 'error' && { color: colors.inkSecondary }]}
      >
        {text}
      </Text>
      {action ? <Button secondary title={action.title} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { paddingVertical: 28 }, title: { ...type.h3, marginBottom: 8 } });
