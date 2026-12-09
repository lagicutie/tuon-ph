import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

/** Will become the Figma "Learning path". */
export default function GameScreen() {
  return (
    <TabScreen title="Learning path">
      <EmptyState
        emoji="🎮"
        title="Your learning path is coming"
        message="Follow units step by step, earn diamonds and unlock the next level."
      />
    </TabScreen>
  );
}
