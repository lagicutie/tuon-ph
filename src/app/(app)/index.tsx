import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { EmptyState } from '@/components/empty-state';
import { ProgressBar } from '@/components/progress-bar';
import { TabScreen } from '@/components/tab-screen';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { useRewards } from '@/hooks/use-rewards';
import { goalMetToday, levelFor, shownStreak, type UserStats } from '@/lib/rewards';
import { useAuth } from '@/providers/auth-provider';

/** Figma "Home": streak, XP, level and today's goal, then "Continue studying". */
export default function HomeScreen() {
  const colors = useBrandColors();
  const { session } = useAuth();
  const username = session?.user.user_metadata?.username as string | undefined;
  const { rewards, today, error, reload } = useRewards();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  let body: ReactNode;
  if (!rewards && !error) {
    body = <ActivityIndicator color={colors.accent} style={styles.loading} accessibilityLabel="Loading your progress" />;
  } else if (!rewards) {
    body = (
      <>
        <FormMessage message={error} />
        <BrandButton label="Try again" variant="outline" onPress={reload} />
      </>
    );
  } else if (!rewards.stats) {
    body = (
      <EmptyState
        emoji="📚"
        title="Start your streak"
        message="Upload a PDF, make a quiz and finish it to earn your first XP. Finish one quiz a day to keep your streak going."
        action={<BrandButton label="Go to Library" onPress={() => router.navigate('/library')} />}
      />
    );
  } else {
    body = <Progress stats={rewards.stats} today={today} />;
  }

  return (
    <TabScreen
      title={username ? `Hi, ${username} 👋` : 'Hi there 👋'}
      align="left"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {body}
    </TabScreen>
  );
}

function Progress({ stats, today }: { stats: UserStats; today: string }) {
  const colors = useBrandColors();
  const streak = shownStreak(stats, today);
  const { level, intoLevel, perLevel } = levelFor(stats.xp);
  const goalDone = goalMetToday(stats, today);

  return (
    <>
      <View style={styles.tiles}>
        <Tile emoji="🔥" value={String(streak)} label="day streak" />
        <Tile emoji="⭐" value={String(stats.xp)} label="total XP" />
        <Tile emoji="🏅" value={String(level)} label="level" />
      </View>

      <View
        style={[styles.card, { backgroundColor: colors.field }]}
        accessible
        accessibilityLabel={`Level ${level}. ${intoLevel} of ${perLevel} XP to level ${level + 1}.`}>
        <View style={styles.cardRow}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Level {level}</Text>
          <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>
            {intoLevel}/{perLevel} XP
          </Text>
        </View>
        <ProgressBar value={intoLevel / perLevel} />
        <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>
          {perLevel - intoLevel} XP to level {level + 1}
        </Text>
      </View>

      <View
        style={[styles.card, { backgroundColor: colors.field, borderColor: goalDone ? colors.accent : colors.border }, styles.goal]}
        accessible
        accessibilityLabel={goalDone ? "Today's goal done" : "Today's goal: finish 1 quiz"}>
        <Text style={styles.goalEmoji}>{goalDone ? '✅' : '🎯'}</Text>
        <View style={styles.flex}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Today&apos;s goal</Text>
          <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>
            {goalDone
              ? 'Done! Come back tomorrow to keep your streak.'
              : streak > 0
                ? `Finish 1 quiz today to keep your ${streak}-day streak.`
                : 'Finish 1 quiz today to start a streak.'}
          </Text>
        </View>
      </View>

      <BrandButton label="Continue studying" onPress={() => router.navigate('/library')} />
      <BrandButton label="See your progress" variant="outline" onPress={() => router.navigate('/profile')} />
    </>
  );
}

function Tile({ emoji, value, label }: { emoji: string; value: string; label: string }) {
  const colors = useBrandColors();
  return (
    <View style={[styles.tile, { backgroundColor: colors.field }]} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.tileEmoji}>{emoji}</Text>
      <Text style={[styles.tileValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  flex: { flex: 1 },
  tiles: { flexDirection: 'row', gap: Spacing.two },
  tile: { flex: 1, borderRadius: Radius.card, paddingVertical: Spacing.three, alignItems: 'center', gap: 2 },
  tileEmoji: { fontSize: 24 },
  tileValue: { fontSize: 22, fontWeight: '900' },
  tileLabel: { fontSize: 12, fontWeight: '600' },
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two, borderWidth: 1.5, borderColor: 'transparent' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardMeta: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  goalEmoji: { fontSize: 28 },
});
