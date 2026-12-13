import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { IconName } from '../../ui/components/Button';
import { colors, space, touch, type } from '../../ui/theme';

/** Device block of "Conexões": icon, name, status text and its actions. */
export function StatusBlock({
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
      <View style={styles.head} accessible accessibilityLabel={`${title}. ${text}`}>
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

export const settingsStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.min,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: space.lg },
});

const styles = StyleSheet.create({
  source: { paddingVertical: space.xs },
  head: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
});
