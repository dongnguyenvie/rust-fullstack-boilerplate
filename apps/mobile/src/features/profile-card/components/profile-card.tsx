import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Briefcase, Check, ChevronUp, GraduationCap, MapPin, Plane } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';
import { locationLabel, workLine } from '../format';
import type { CardProfile } from '../types';
import { COLORS, GRADIENTS } from '@/shared/theme/colors';

/** Tap the left or right third of the photo to step through photos, as on the deck. */
export function PhotoPager({
  photos: held,
  className,
}: {
  photos: CardProfile['photos'];
  className?: string;
}) {
  const { t } = useTranslation();
  const photos = held ?? [];
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, photos.length - 1)];
  const step = (delta: number) => setIndex((i) => Math.max(0, Math.min(photos.length - 1, i + delta)));

  return (
    <View className={cn('overflow-hidden bg-muted', className)}>
      {current ? (
        <Image source={{ uri: current.url }} style={{ flex: 1 }} contentFit="cover" transition={150} />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted-foreground">{t('profileCard.noPhotos')}</Text>
        </View>
      )}
      {photos.length > 1 ? (
        <>
          <View className="absolute inset-x-3 top-2.5 flex-row gap-1">
            {photos.map((photo, i) => (
              <View
                key={photo.id}
                className={cn('h-[3px] flex-1 rounded-sm', i === index ? 'bg-white' : 'bg-white/45')}
              />
            ))}
          </View>
          <Pressable
            className="absolute bottom-0 left-0 top-0 w-1/3"
            onPress={() => step(-1)}
            aria-label={t('profileCard.previousPhoto')}
          />
          <Pressable
            className="absolute bottom-0 right-0 top-0 w-1/3"
            onPress={() => step(1)}
            aria-label={t('profileCard.nextPhoto')}
          />
        </>
      ) : null}
    </View>
  );
}

/** DIS-84: green dot plus "Recently active"; nothing when not recently active. */
export function RecentlyActive({
  profile,
  className,
  textClassName,
}: {
  profile: CardProfile;
  className?: string;
  textClassName?: string;
}) {
  const { t } = useTranslation();
  if (!profile.recentlyActive) return null;
  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      <View className="size-[13px] items-center justify-center rounded-full bg-like/30">
        <View className="size-[7px] rounded-full bg-like" />
      </View>
      <Text className={cn('text-sm', textClassName)}>{t('profileCard.recentlyActive')}</Text>
    </View>
  );
}

/** The info overlay fades from clear to this over the bottom of the photo. */
/** Interests shown as chips on the card; the full profile lists them all. */
const CARD_INTERESTS = 3;

/** PRO-132 on the card: the blue round check next to the age. */
function VerifiedDot() {
  const { t } = useTranslation();
  return (
    <View
      className="size-5 items-center justify-center rounded-full bg-superlike"
      aria-label={t('verification.badge')}
    >
      <Check size={12} color={COLORS.white} strokeWidth={3.5} />
    </View>
  );
}

/**
 * The deck card (DIS-13): photos with progress bars, then over a dark gradient the name, age and
 * Verified check, a meta line (recently active, work or school, distance) and up to three interests.
 * `onOpen` shows the full profile.
 */
export function ProfileCard({
  profile,
  onOpen,
  className,
}: {
  profile: CardProfile;
  onOpen?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const work = workLine(t, profile);
  const location = locationLabel(t, profile);
  const interests = (profile.interests ?? []).slice(0, CARD_INTERESTS);

  return (
    <View
      className={cn(
        'aspect-[2/3] w-full overflow-hidden rounded-[26px] bg-muted shadow-lg shadow-black/20',
        className,
      )}
    >
      <PhotoPager photos={profile.photos} className="flex-1" />
      <Pressable className="absolute inset-x-0 bottom-0" onPress={onOpen} disabled={!onOpen}>
        <LinearGradient
          colors={GRADIENTS.scrim}
          style={{ paddingTop: 70, paddingHorizontal: 18, paddingBottom: 18, gap: 4 }}
        >
          <View className="flex-row items-end justify-between gap-2">
            <View className="flex-1 flex-row items-center gap-2">
              <Text className="shrink text-[26px] font-bold text-white" numberOfLines={1}>
                {profile.firstName ?? ''}
              </Text>
              {profile.age != null ? (
                <Text className="text-[26px] font-medium text-white/90">{profile.age}</Text>
              ) : null}
              {profile.verified ? <VerifiedDot /> : null}
            </View>
            {onOpen ? (
              <View
                className="size-8 items-center justify-center rounded-full bg-white/20"
                aria-label={t('profileCard.open')}
              >
                <ChevronUp size={20} color={COLORS.white} />
              </View>
            ) : null}
          </View>
          <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
            <RecentlyActive profile={profile} textClassName="text-[13px] text-white/90" />
            {location ? (
              <View className="flex-row items-center gap-1">
                {location.away ? (
                  <Plane size={13} color={COLORS.white} />
                ) : (
                  <MapPin size={13} color={COLORS.white} />
                )}
                <Text className="text-[13px] text-white/90">{location.text}</Text>
              </View>
            ) : null}
            {work || profile.school ? (
              <View className="shrink flex-row items-center gap-1">
                {work ? (
                  <Briefcase size={13} color={COLORS.white} />
                ) : (
                  <GraduationCap size={13} color={COLORS.white} />
                )}
                <Text className="shrink text-[13px] text-white/90" numberOfLines={1}>
                  {work ?? profile.school}
                </Text>
              </View>
            ) : null}
          </View>
          {interests.length > 0 ? (
            <View className="mt-1.5 flex-row flex-wrap gap-1.5">
              {interests.map((key) => (
                <View key={key} className="rounded-full bg-white/20 px-2.5 py-1">
                  <Text className="text-[11px] font-bold text-white">
                    {t(`profile.interests.${key}`, { defaultValue: key })}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </LinearGradient>
      </Pressable>
    </View>
  );
}
