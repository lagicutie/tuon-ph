import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { useRewards } from '@/hooks/use-rewards';
import { BADGES, type EarnedBadge } from '@/lib/rewards';

/** Figma "Rewards": the badges, earned ones in color and locked ones greyed out. */
export default function RewardsScreen() {
  const colors = useBrandColors();
  const { rewards, error, reload } = useRewards();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  let body: ReactNode;
  if (!rewards && !error) {
    body = <ActivityIndicator color={colors.accent} style={styles.loading} accessibilityLabel="Loading your badges" />;
  } else if (!rewards) {
    body = (
      <>
        <FormMessage message={error} />
        <BrandButton label="Try again" variant="outline" onPress={reload} />
      </>
    );
  } else {
    const earnedCount = BADGES.filter((b) => rewards.badges.some((e) => e.badge === b.key)).length;
    body = (
      <>
        {earnedCount === 0 ? (
          <EmptyState
            emoji="🎁"
            title="No badges yet"
            message="Finish your first quiz to earn your first badge. Here's what you can collect."
            action={<BrandButton label="Go to Library" onPress={() => router.navigate('/library')} />}
          />
        ) : (
          <Text style={[styles.summary, { color: colors.textSecondary }]}>
            {earnedCount} of {BADGES.length} badges earned
          </Text>
        )}
        {BADGES.map((b) => (
          <BadgeRow key={b.key} badge={b} earned={rewards.badges.find((e) => e.badge === b.key)} />
        ))}
      </>
    );
  }

  return (
    <TabScreen title="Rewards" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {body}
    </TabScreen>
  );
}

function BadgeRow({ badge, earned }: { badge: (typeof BADGES)[number]; earned?: EarnedBadge }) {
  const colors = useBrandColors();
  const when = earned ? new Date(earned.earned_at).toLocaleDateString() : null;
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.field, borderColor: earned ? colors.accent : colors.border },
        !earned && styles.locked,
      ]}
      accessible
      accessibilityLabel={earned ? `${badge.title}, earned ${when}` : `${badge.title}, locked. ${badge.how}`}>
      <View style={[styles.circle, { backgroundColor: colors.background, borderColor: earned ? colors.accent : colors.border }]}>
        <Text style={styles.emoji}>{earned ? badge.emoji : '🔒'}</Text>
      </View>
      <View style={styles.flex}>
        <Text style={[styles.title, { color: colors.text }]}>{badge.title}</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>{earned ? `Earned ${when}` : badge.how}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  flex: { flex: 1 },
  summary: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderRadius: Radius.card, borderWidth: 1.5, padding: Spacing.three },
  locked: { opacity: 0.6 },
  circle: { width: 52, height: 52, borderRadius: Radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 24 },
  title: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
});
