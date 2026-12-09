import type { PropsWithChildren, ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type RefreshControlProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

type TabScreenProps = PropsWithChildren<{
  title: string;
  /** Figma: Home's greeting is left-aligned; other tab titles are centered. */
  align?: 'left' | 'center';
  /** Optional element on the right of the title (e.g. settings gear). */
  headerRight?: ReactNode;
  /** Pull-to-refresh, e.g. <RefreshControl …/>. */
  refreshControl?: ReactElement<RefreshControlProps>;
}>;

/** Shared layout for the five tab screens: safe area, title, scrolling body clear of the tab bar. */
export function TabScreen({ title, align = 'center', headerRight, refreshControl, children }: TabScreenProps) {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // Leave room for the floating tab bar.
          { paddingBottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.four },
        ]}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <View style={[styles.header, align === 'center' && styles.headerCenter]}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }, align === 'center' && styles.titleCenter]}>
              {title}
            </Text>
            {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
          </View>
          <View style={styles.body}>{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: Spacing.four },
  column: { width: '100%', maxWidth: 560 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56, marginBottom: Spacing.two },
  headerCenter: { justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', flex: 1 },
  titleCenter: { textAlign: 'center', fontSize: 20 },
  headerRight: { position: 'absolute', right: 0 },
  body: { gap: Spacing.three },
});
