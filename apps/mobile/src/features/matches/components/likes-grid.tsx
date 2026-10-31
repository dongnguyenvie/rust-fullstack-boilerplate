import { Image } from 'expo-image';
import { Heart, Star, User } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/shared/ui/skeleton';
import { Text } from '@/shared/ui/text';
import { nameAge } from '@/features/profile-card';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import type { LikeCard, LikePreview } from '../hooks/use-likes-you';
import { COLORS } from '@/shared/theme/colors';

/** Two columns, portrait tiles. */
const TILE = 'aspect-[3/4] w-[48%] overflow-hidden rounded-card bg-muted';

/** MAT-27: a server-blurred image only; a liker without an approved photo is a plain tile. */
export function BlurredTile({ preview, onPress }: { preview: LikePreview; onPress: () => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Pressable className={TILE} onPress={onPress} aria-label={t('matches.likes.hidden')}>
      {preview.imageUrl ? (
        <Image
          source={{ uri: preview.imageUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-accent">
          <User size={40} color={colors.primary} />
        </View>
      )}
      <View className="absolute inset-0 items-center justify-center">
        <Heart size={28} color={COLORS.white} fill={COLORS.white} />
      </View>
    </Pressable>
  );
}

/** MAT-28: a Gold member sees who it is; super likes carry a star. */
export function LikerTile({ card, onPress }: { card: LikeCard; onPress: () => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const photo = card.profile.photos?.[0]?.url;
  return (
    <Pressable className={TILE} onPress={onPress} aria-label={nameAge(card.profile)}>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-accent">
          <User size={40} color={colors.primary} />
        </View>
      )}
      <View className="absolute inset-x-0 bottom-0 bg-black/40 px-3 py-2">
        <Text className="font-bold text-white" numberOfLines={1}>
          {nameAge(card.profile)}
        </Text>
      </View>
      {card.isSuperLike ? (
        <View className="absolute right-2 top-2 flex-row items-center gap-1 rounded-full bg-superlike px-2 py-1">
          <Star size={12} color={COLORS.white} fill={COLORS.white} />
          <Text className="text-xs font-semibold text-white">{t('matches.likes.superLike')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function LikesGridSkeleton() {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="aspect-[3/4] w-[48%] rounded-card" />
      ))}
    </View>
  );
}
