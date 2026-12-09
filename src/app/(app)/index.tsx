import { router } from 'expo-router';

import { BrandButton } from '@/components/auth/brand-button';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { useAuth } from '@/providers/auth-provider';

/** Figma "Home". Streak, XP and league cards arrive once there is study data to show. */
export default function HomeScreen() {
  const { session } = useAuth();
  const username = session?.user.user_metadata?.username as string | undefined;

  return (
    <TabScreen title={username ? `Hi, ${username} 👋` : 'Hi there 👋'} align="left">
      <EmptyState
        emoji="📚"
        title="Continue learning"
        message="Your lessons will show here after you upload your first PDF."
        action={<BrandButton label="Go to Library" onPress={() => router.navigate('/library')} />}
      />
    </TabScreen>
  );
}
