import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { INTRO_SLIDES } from '@/constants/intro-slides';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import { markIntroSeen } from '@/lib/onboarding';

/** Figma "Intro 1–3": swipe or tap the arrow; Skip or the last arrow goes to Welcome. */
export default function IntroScreen() {
  const colors = useBrandColors();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === INTRO_SLIDES.length - 1;

  const goTo = (next: number) => {
    setIndex(next);
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
  };

  const finish = () => {
    markIntroSeen();
    router.replace('/welcome');
  };

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(event.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(page, INTRO_SLIDES.length - 1)));
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => goTo(index - 1)}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous"
          hitSlop={12}
          style={[styles.topButton, index === 0 && styles.hidden]}>
          <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
        </Pressable>

        <View style={styles.dots} accessibilityLabel={`Step ${index + 1} of ${INTRO_SLIDES.length}`}>
          {INTRO_SLIDES.map((slide, i) => (
            <View
              key={slide.key}
              style={[
                styles.dot,
                { backgroundColor: i === index ? colors.accent : colors.border },
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>

        <Pressable
          onPress={finish}
          accessibilityRole="button"
          accessibilityLabel="Skip intro"
          hitSlop={12}
          style={styles.topButton}>
          <Text style={[styles.skip, { color: colors.textSecondary }]}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.pager}>
        {INTRO_SLIDES.map((slide) => (
          <View key={slide.key} style={[styles.slide, { width }]}>
            <View style={styles.slideContent}>
              <View style={[styles.illustration, { borderColor: colors.accent, backgroundColor: colors.field }]}>
                <Text style={styles.emoji} accessibilityElementsHidden importantForAccessibility="no">
                  {slide.emoji}
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
                {slide.title}
              </Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>{slide.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.bottom}>
        <Pressable
          onPress={() => (isLast ? finish() : goTo(index + 1))}
          accessibilityRole="button"
          accessibilityLabel={isLast ? 'Finish intro' : 'Next'}
          style={({ pressed }) => [styles.next, { backgroundColor: colors.primary }, pressed && styles.pressed]}>
          <Text style={[styles.nextIcon, { color: colors.onPrimary }]}>→</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    minHeight: 48,
  },
  topButton: { minWidth: 44, minHeight: 44, justifyContent: 'center' },
  hidden: { opacity: 0 },
  backIcon: { fontSize: 32, lineHeight: 36, fontWeight: '600' },
  skip: { fontSize: 14, fontWeight: '700', textAlign: 'right' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: Radius.pill },
  dotActive: { width: 22 },
  pager: { flex: 1 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.four },
  slideContent: { alignItems: 'center', maxWidth: 420, gap: Spacing.three },
  illustration: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  emoji: { fontSize: 56 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  bottom: { alignItems: 'center', paddingBottom: Spacing.six, paddingTop: Spacing.three },
  next: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextIcon: { fontSize: 26, fontWeight: '700' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
