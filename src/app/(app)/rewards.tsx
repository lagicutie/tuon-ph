import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

/** Figma "Rewards". */
export default function RewardsScreen() {
  return (
    <TabScreen title="Rewards">
      <EmptyState
        emoji="🎁"
        title="Rewards are coming"
        message="Level up, collect badges and claim a daily reward for keeping your streak."
      />
    </TabScreen>
  );
}
