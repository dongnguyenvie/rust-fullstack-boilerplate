import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Star, User } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useQuery } from 'urql';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage, readApiError } from '@/lib/graphql';
import { celebrationPayload, type Celebration } from './celebrate';
import { Confetti } from './confetti';
import { MatchDocument, MyPhotosDocument } from '@/graphql';
import { COLORS, GRADIENTS } from '@/lib/colors';

/** Mockup `.match-screen`: plum night to rose at 160deg, with an ember glow above the photos. */
const PHOTO_SHADOW = { shadowColor: COLORS.black, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 16 }, elevation: 12 } as const;

function Backdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={GRADIENTS.match} locations={[0, 0.55, 1]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="30%" rx="55%" ry="55%">
            <Stop offset="0" stopColor={COLORS.orange} stopOpacity={0.55} />
            <Stop offset="1" stopColor={COLORS.orange} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glow)" />
      </Svg>
    </View>
  );
}

function Photo({ url, delay }: { url?: string | null; delay: number }) {
  return (
    <Animated.View
      entering={ZoomIn.delay(delay).springify().damping(12)}
      className="size-[118px] overflow-hidden rounded-full border-4 border-white bg-white/20"
      style={PHOTO_SHADOW}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <View className="flex-1 items-center justify-center">
          <User size={56} color={COLORS.white} />
        </View>
      )}
    </Animated.View>
  );
}

/**
 * "It's a match" (MAT-10, MAT-11): both photos, confetti, "Send a message" and
 * "Keep swiping". Takes the payload the swipe or `matchCreated` carried, else fetches
 * `match(id)` (push deep link, MAT-13).
 */
export function ItsAMatch({ matchId, onMessage, onClose }: { matchId: string; onMessage: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const known = celebrationPayload(matchId);
  const [fetched] = useQuery({ query: MatchDocument, variables: { input: { id: matchId } }, pause: !!known });
  const [mine] = useQuery({ query: MyPhotosDocument });
  const match: Celebration | undefined = known ?? fetched.data?.match.match;
  const myPhoto = mine.data?.myPhotos.photos[0]?.url;

  useEffect(() => {
    if (match) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [!!match]);

  if (!match) {
    const gone = fetched.error && readApiError(fetched.error).code === 'NOT_FOUND';
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-plum-900 px-8">
        <Backdrop />
        {fetched.fetching || !fetched.error ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <>
            <Text className="text-center text-lg text-white">{gone ? t('matches.celebration.gone') : errorMessage(t, 'matches', readApiError(fetched.error))}</Text>
            <Button variant="outline" className="border-white/40 bg-transparent" onPress={onClose}>
              <Text className="text-white">{t('common.close')}</Text>
            </Button>
          </>
        )}
      </SafeAreaView>
    );
  }

  const name = match.other.firstName ?? '';
  return (
    <SafeAreaView className="flex-1 bg-plum-900">
      <Backdrop />
      <View className="flex-1 items-center justify-center px-6">
        <Animated.View entering={FadeInDown.duration(500)} className="items-center gap-1">
          <Text className="text-xs font-bold uppercase tracking-[1.5px] text-white/75">{t('matches.celebration.eyebrow', { name })}</Text>
          <Text className="text-center font-display-italic text-[42px] leading-[54px] text-white">{t('matches.celebration.title')}</Text>
        </Animated.View>
        <View className="mb-[30px] mt-[26px] flex-row items-center">
          <Photo url={myPhoto} delay={150} />
          <View className="-ml-[26px]">
            <Photo url={match.other.photos[0]?.url} delay={300} />
          </View>
        </View>
        <Text className="text-center text-white/85">{t('matches.celebration.body', { name })}</Text>
        {match.isSuperLike ? (
          <Animated.View entering={FadeIn.delay(600)} className="mt-4 flex-row items-center gap-2 rounded-full bg-white/15 px-4 py-2">
            <Star size={16} color={COLORS.white} fill={COLORS.white} />
            <Text className="font-semibold text-white">{t('matches.celebration.superLike')}</Text>
          </Animated.View>
        ) : null}
      </View>
      <Animated.View entering={FadeInDown.delay(500)} className="gap-2.5 px-6 pb-6">
        <Button variant="primary" onPress={onMessage}>
          <Text>{t('matches.celebration.message')}</Text>
        </Button>
        <Button variant="outline" className="border-white/40 bg-transparent" onPress={onClose}>
          <Text className="text-white">{t('matches.celebration.keepSwiping')}</Text>
        </Button>
      </Animated.View>
      <Confetti />
    </SafeAreaView>
  );
}
