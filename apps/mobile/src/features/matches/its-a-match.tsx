import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Star, User } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from 'urql';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { readAuthError } from '@/features/auth';
import { celebrationPayload, type Celebration } from './celebrate';
import { Confetti } from './confetti';
import { MatchQuery, MyMainPhotoQuery } from './matches.graphql';

function Photo({ url, tilt, delay }: { url?: string | null; tilt: number; delay: number }) {
  return (
    <Animated.View
      entering={ZoomIn.delay(delay).springify().damping(12)}
      className="size-36 overflow-hidden rounded-full border-4 border-white bg-white/20"
      style={{ transform: [{ rotate: `${tilt}deg` }] }}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <View className="flex-1 items-center justify-center">
          <User size={56} color="#FFFFFF" />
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
  const [fetched] = useQuery({ query: MatchQuery, variables: { id: matchId }, pause: !!known });
  const [mine] = useQuery({ query: MyMainPhotoQuery });
  const match: Celebration | undefined = known ?? fetched.data?.match;
  const myPhoto = mine.data?.myPhotos.data[0]?.url;

  useEffect(() => {
    if (match) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [!!match]);

  if (!match) {
    const gone = fetched.error && readAuthError(fetched.error).code === 'NOT_FOUND';
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-brand px-8">
        {fetched.fetching || !fetched.error ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Text className="text-center text-lg text-white">{t(gone ? 'matches.celebration.gone' : 'matches.celebration.failed')}</Text>
            <Button variant="outline" onPress={onClose}>
              <Text>{t('matches.celebration.close')}</Text>
            </Button>
          </>
        )}
      </SafeAreaView>
    );
  }

  const name = match.other.firstName ?? '';
  return (
    <SafeAreaView className="flex-1 bg-brand">
      <View className="flex-1 items-center justify-center gap-8 px-8">
        <Animated.View entering={FadeInDown.duration(500)} className="items-center gap-2">
          <Text className="text-center text-5xl font-extrabold italic text-white">{t('matches.celebration.title')}</Text>
          <Text className="text-center text-lg text-white/90">{t('matches.celebration.body', { name })}</Text>
        </Animated.View>
        <View className="flex-row items-center">
          <Photo url={myPhoto} tilt={-8} delay={150} />
          <View className="-ml-6">
            <Photo url={match.other.photos[0]?.url} tilt={8} delay={300} />
          </View>
        </View>
        {match.isSuperLike ? (
          <Animated.View entering={FadeIn.delay(600)} className="flex-row items-center gap-2 rounded-full bg-white/15 px-4 py-2">
            <Star size={16} color="#FFFFFF" fill="#FFFFFF" />
            <Text className="font-semibold text-white">{t('matches.celebration.superLike')}</Text>
          </Animated.View>
        ) : null}
      </View>
      <Animated.View entering={FadeInDown.delay(500)} className="gap-3 px-8 pb-6">
        <Button className="bg-white" onPress={onMessage}>
          <Text className="text-brand">{t('matches.celebration.message')}</Text>
        </Button>
        <Button variant="ghost" onPress={onClose}>
          <Text className="text-white">{t('matches.celebration.keepSwiping')}</Text>
        </Button>
      </Animated.View>
      <Confetti />
    </SafeAreaView>
  );
}
