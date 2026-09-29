import { Image } from 'expo-image';
import { Briefcase, ChevronUp, GraduationCap, MapPin, Plane } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { VerifiedBadge } from '@/features/verification/verified-badge';
import { locationLabel, nameAge, workLine } from './format';
import type { CardProfile } from './types';

/** Tap the left or right third of the photo to step through photos, as on the deck. */
export function PhotoPager({ photos, className }: { photos: CardProfile['photos']; className?: string }) {
  const { t } = useTranslation();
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
          <View className="absolute inset-x-2 top-2 flex-row gap-1">
            {photos.map((photo, i) => (
              <View key={photo.id} className={cn('h-1 flex-1 rounded-full', i === index ? 'bg-white' : 'bg-white/40')} />
            ))}
          </View>
          <Pressable className="absolute bottom-0 left-0 top-0 w-1/3" onPress={() => step(-1)} aria-label={t('profileCard.previousPhoto')} />
          <Pressable className="absolute bottom-0 right-0 top-0 w-1/3" onPress={() => step(1)} aria-label={t('profileCard.nextPhoto')} />
        </>
      ) : null}
    </View>
  );
}

/** DIS-84: green dot plus "Recently active"; nothing when not recently active. */
export function RecentlyActive({ profile, className, textClassName }: { profile: CardProfile; className?: string; textClassName?: string }) {
  const { t } = useTranslation();
  if (!profile.recentlyActive) return null;
  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      <View className="size-2.5 rounded-full bg-like" />
      <Text className={cn('text-sm', textClassName)}>{t('profileCard.recentlyActive')}</Text>
    </View>
  );
}

/** The deck card (DIS-13): photos, name and age, then work or school and distance. `onOpen` shows the full profile. */
export function ProfileCard({ profile, onOpen, className }: { profile: CardProfile; onOpen?: () => void; className?: string }) {
  const { t } = useTranslation();
  const work = workLine(t, profile);
  const location = locationLabel(t, profile);

  return (
    <View className={cn('aspect-[2/3] w-full overflow-hidden rounded-card bg-muted shadow-lg shadow-black/20', className)}>
      <PhotoPager photos={profile.photos} className="flex-1" />
      <Pressable className="absolute inset-x-0 bottom-0 gap-1 bg-black/40 px-5 pb-5 pt-4" onPress={onOpen} disabled={!onOpen}>
        <View className="flex-row items-end justify-between gap-2">
          <View className="flex-1 flex-row items-center gap-2">
            <Text className="shrink text-3xl font-extrabold text-white" numberOfLines={1}>
              {nameAge(profile)}
            </Text>
            <VerifiedBadge verified={profile.verified} />
          </View>
          {onOpen ? (
            <View className="size-8 items-center justify-center rounded-full bg-white/90" aria-label={t('profileCard.open')}>
              <ChevronUp size={20} color="#363636" />
            </View>
          ) : null}
        </View>
        <RecentlyActive profile={profile} textClassName="text-white" />
        {work ? (
          <View className="flex-row items-center gap-2">
            <Briefcase size={16} color="#FFFFFF" />
            <Text className="flex-1 text-white" numberOfLines={1}>{work}</Text>
          </View>
        ) : profile.school ? (
          <View className="flex-row items-center gap-2">
            <GraduationCap size={16} color="#FFFFFF" />
            <Text className="flex-1 text-white" numberOfLines={1}>{profile.school}</Text>
          </View>
        ) : null}
        {location ? (
          <View className="flex-row items-center gap-2">
            {location.away ? <Plane size={16} color="#FFFFFF" /> : <MapPin size={16} color="#FFFFFF" />}
            <Text className="text-white">{location.text}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
