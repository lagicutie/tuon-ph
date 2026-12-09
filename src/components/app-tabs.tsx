import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';

/** Height of the floating bar itself (Figma "Nav · Labeled" is 366×76). */
export const TAB_BAR_HEIGHT = 76;

const TABS = [
  { name: 'index', href: '/', label: 'Home', icon: '🏠' },
  { name: 'library', href: '/library', label: 'Library', icon: '📖' },
  { name: 'game', href: '/game', label: 'Game', icon: '🎮' },
  { name: 'rewards', href: '/rewards', label: 'Rewards', icon: '🎁' },
  { name: 'profile', href: '/profile', label: 'Profile', icon: '👤' },
] as const;

/**
 * Tuon PH bottom navigation, matching the Figma "Nav" component:
 * a floating cloud-blue bar; the active tab's icon sits in a baby-blue circle.
 * Same component on Android, iOS and web.
 */
export default function AppTabs() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();

  return (
    <Tabs>
      <TabSlot style={[styles.slot, { backgroundColor: colors.background }]} />
      {/* asChild: on web, expo-router refuses a style array on a <Slot> child (white page), so flatten it. */}
      <TabList asChild>
        <View
          style={StyleSheet.flatten([styles.barWrap, { paddingBottom: Math.max(insets.bottom, Spacing.two) }])}
          pointerEvents="box-none">
          <View style={[styles.bar, { backgroundColor: colors.field, borderColor: colors.border }]}>
            {TABS.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
                <TabButton icon={tab.icon} label={tab.label} />
              </TabTrigger>
            ))}
          </View>
        </View>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: string; label: string };

function TabButton({ icon, label, isFocused, ...props }: TabButtonProps) {
  const colors = useBrandColors();
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
      <View style={[styles.iconCircle, isFocused && { backgroundColor: colors.accent }]}>
        <Text style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">
          {icon}
        </Text>
      </View>
      <Text
        style={[styles.label, { color: isFocused ? colors.text : colors.textSecondary }, isFocused && styles.labelActive]}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  barWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
  },
  bar: {
    flexDirection: 'row',
    width: '100%',
    // Phone first; on tablet and web keep the bar phone-sized and centered.
    maxWidth: 480,
    height: TAB_BAR_HEIGHT,
    borderRadius: Radius.card + 8,
    borderWidth: 1,
    paddingHorizontal: Spacing.one,
    alignItems: 'center',
    justifyContent: 'space-around',
    // Soft shadow so the bar floats above content (iOS/web + Android).
    shadowColor: '#243b53',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 60 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20 },
  label: { fontSize: 11, fontWeight: '600' },
  labelActive: { fontWeight: '800' },
  pressed: { opacity: 0.7 },
});
