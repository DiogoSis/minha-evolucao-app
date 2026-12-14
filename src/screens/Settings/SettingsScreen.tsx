import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import Constants from 'expo-constants';
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppNavigation, type SettingsSection, type TabParams } from '../../app/navigation';
import { useDailySummary, useProfile } from '../../hooks/useData';
import { useBusy } from '../../hooks/useBusy';
import { LinkButton } from '../../ui/components/Button';
import { DemoBanner, ScreenHeader, SectionHeader, screenStyles } from '../../ui/components/Layout';
import { space, type } from '../../ui/theme';
import { ConnectionsSection } from './ConnectionsSection';
import { DemoSection, ExportList, GoalsList } from './DataSections';
import { NutritionSection } from './NutritionSection';
import { ProfileSection } from './ProfileSection';
import { ReferencesSection } from './ReferencesSection';
import type { BusyKey } from './types';

/** Scrolls to the section named in the params (`openSettings(nav, section)`), again on every `request`. */
function useSectionScroll(section: SettingsSection | undefined, request: number | undefined) {
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<SettingsSection, number>>>({});
  useEffect(() => {
    if (!section) return;
    const timer = setTimeout(
      () => scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[section] ?? 0) - space.lg), animated: true }),
      300,
    );
    return () => clearTimeout(timer);
  }, [section, request]);
  const setOffset = (s: SettingsSection, y: number) => {
    offsets.current[s] = y;
  };
  return { scroll, setOffset };
}

export function SettingsScreen({ route }: BottomTabScreenProps<TabParams, 'Settings'>) {
  const nav = useAppNavigation();
  const profile = useProfile().data;
  const summary = useDailySummary();
  const busy = useBusy<BusyKey>();
  const { scroll, setOffset } = useSectionScroll(route.params?.section, route.params?.request);
  const anchored = (section: SettingsSection, title: string): ReactNode => (
    <View onLayout={e => setOffset(section, e.nativeEvent.layout.y)}>
      <SectionHeader title={title} />
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Ajustes" subtitle="Seu perfil, de onde vêm seus dados e o que fazer com eles." />
        <DemoBanner />

        {anchored('profile', 'Perfil')}
        <ProfileSection {...busy} />

        {anchored('nutrition', 'Nutrição e rotina')}
        <NutritionSection />

        <SectionHeader title="Referências" />
        <ReferencesSection profile={profile} lastKg={summary.data?.weight?.value ?? null} />

        {anchored('connections', 'Conexões')}
        <ConnectionsSection {...busy} />

        {anchored('goals', 'Metas')}
        <GoalsList />

        {anchored('export', 'Exportar')}
        <ExportList {...busy} />

        <DemoSection />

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
