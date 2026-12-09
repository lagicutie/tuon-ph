import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { ProgressSection } from '@/components/progress-section';
import { TabScreen } from '@/components/tab-screen';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { useProgress } from '@/hooks/use-progress';
import { friendlyAuthError } from '@/lib/auth-validation';
import { useAuth } from '@/providers/auth-provider';

/** Figma "Profile": account card, then Progress (T-006), then Log out. */
export default function ProfileScreen() {
  const colors = useBrandColors();
  const { session, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { progress, error: progressError, reload } = useProgress();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const username = (session?.user.user_metadata?.username as string | undefined) ?? 'Student';
  const email = session?.user.email ?? '';

  const handleSignOut = async () => {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
      // The root layout sends the user back to Welcome.
    } catch (e) {
      setError(friendlyAuthError(e));
      setSigningOut(false);
    }
  };

  return (
    <TabScreen title="Profile" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View style={[styles.card, { backgroundColor: colors.field }]}>
        <View style={[styles.avatar, { borderColor: colors.accent, backgroundColor: colors.background }]}>
          <Text style={styles.avatarEmoji} accessibilityElementsHidden importantForAccessibility="no">
            🦊
          </Text>
        </View>
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {username}
          </Text>
          <Text style={[styles.email, { color: colors.textSecondary }]} numberOfLines={1}>
            {email}
          </Text>
        </View>
      </View>

      <ProgressSection progress={progress} error={progressError} onRetry={reload} />

      <FormMessage message={error} />
      <BrandButton label="Log out" variant="outline" onPress={handleSignOut} loading={signingOut} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: { fontSize: 30 },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '800' },
  email: { fontSize: 13 },
});
