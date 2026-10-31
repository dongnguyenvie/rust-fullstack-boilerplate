import { Image } from 'expo-image';
import { Briefcase, GraduationCap, MapPin, Plane, Ruler, Search, User, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/shared/ui/text';
import { VerifiedBadge } from '@/features/verification';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { locationLabel, nameAge, workLine } from '../format';
import { LifestyleChips, lifestyleEntries } from './lifestyle-chips';
import { LoopingVideo } from './looping-video';
import { PhotoPager, RecentlyActive } from './profile-card';
import { ArtistGrid, PromptCard, TrackRow } from './profile-extras';
import type { CardProfile } from '../types';

function InfoRow({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <View className="flex-row items-center gap-3">
      {icon}
      <Text className="flex-1">{children}</Text>
    </View>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold uppercase text-muted-foreground">{title}</Text>
      {children}
    </View>
  );
}

type MediaItem =
  | { kind: 'photo'; photo: NonNullable<CardProfile['photos']>[number] }
  | { kind: 'video'; video: NonNullable<CardProfile['video']> }
  | { kind: 'prompt'; prompt: { key: string; answer: string } };

/**
 * PRO-143, PRO-154: photo 1, the video, prompt 1, photo 2, prompt 2, photo 3, prompt 3, then
 * the remaining photos; prompts with no photo left to follow come next.
 */
function mediaStream(profile: CardProfile): MediaItem[] {
  const photos = profile.photos ?? [];
  const prompts = profile.prompts ?? [];
  const items: MediaItem[] = [];
  const count = Math.max(photos.length, prompts.length);
  for (let i = 0; i < count; i++) {
    const photo = photos[i];
    if (photo) items.push({ kind: 'photo', photo });
    if (i === 0 && profile.video) items.push({ kind: 'video', video: profile.video });
    const prompt = prompts[i];
    if (prompt) items.push({ kind: 'prompt', prompt });
  }
  if (count === 0 && profile.video) items.push({ kind: 'video', video: profile.video });
  return items;
}

function MediaStream({ items }: { items: MediaItem[] }) {
  return (
    <View className="gap-4">
      {items.map((item, index) => {
        if (item.kind === 'photo') {
          return (
            <View
              key={`photo-${item.photo.id}`}
              className="aspect-[3/4] w-full overflow-hidden rounded-card bg-muted"
            >
              <Image
                source={{ uri: item.photo.url }}
                style={{ flex: 1 }}
                contentFit="cover"
                transition={150}
              />
            </View>
          );
        }
        if (item.kind === 'video') {
          return (
            <LoopingVideo
              key={`video-${index}`}
              url={item.video.url}
              width={item.video.width}
              height={item.video.height}
              className="rounded-card"
            />
          );
        }
        return <PromptCard key={`prompt-${item.prompt.key}`} prompt={item.prompt} className="mx-5" />;
      })}
    </View>
  );
}

/** Everything a member shows (PRO-30..36, PRO-80), in the order the full profile lists it. */
export function ProfileDetails({ profile }: { profile: CardProfile }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const work = workLine(t, profile);
  const location = locationLabel(t, profile);
  // Without prompts or a video the photos stay in the tap-through pager on top.
  const stream = (profile.prompts?.length ?? 0) > 0 || !!profile.video;
  const spotify = profile.spotify;
  const heading = (
    <>
      <View className="flex-row items-center gap-2">
        <Text className="shrink text-3xl font-extrabold">{nameAge(profile)}</Text>
        <VerifiedBadge verified={profile.verified} size={26} />
      </View>
      <RecentlyActive profile={profile} textClassName="text-muted-foreground" />
    </>
  );

  return (
    <View className="gap-5">
      {stream ? (
        <>
          <View className="gap-1 px-5 pr-16 pt-5">{heading}</View>
          <MediaStream items={mediaStream(profile)} />
        </>
      ) : (
        <PhotoPager photos={profile.photos} className="aspect-[3/4] w-full rounded-card" />
      )}
      <View className="gap-5 px-5">
        {stream ? null : <View className="gap-1">{heading}</View>}
        <View className="gap-2">
          {work ? <InfoRow icon={<Briefcase size={18} color={colors.muted} />}>{work}</InfoRow> : null}
          {profile.school ? (
            <InfoRow icon={<GraduationCap size={18} color={colors.muted} />}>{profile.school}</InfoRow>
          ) : null}
          {profile.gender ? (
            <InfoRow icon={<User size={18} color={colors.muted} />}>
              {t(`onboarding.genders.${profile.gender}`)}
            </InfoRow>
          ) : null}
          {profile.heightCm ? (
            <InfoRow icon={<Ruler size={18} color={colors.muted} />}>
              {t('profileCard.height', { cm: profile.heightCm })}
            </InfoRow>
          ) : null}
          {location ? (
            <InfoRow
              icon={
                location.away ? (
                  <Plane size={18} color={colors.muted} />
                ) : (
                  <MapPin size={18} color={colors.muted} />
                )
              }
            >
              {location.text}
            </InfoRow>
          ) : null}
        </View>
        {profile.lookingFor ? (
          <DetailSection title={t('profileCard.lookingForTitle')}>
            <InfoRow icon={<Search size={18} color={colors.muted} />}>
              {t(`profileCard.lookingFor.${profile.lookingFor}`)}
            </InfoRow>
          </DetailSection>
        ) : null}
        {profile.bio ? (
          <DetailSection title={t('profileCard.aboutTitle', { name: profile.firstName ?? '' })}>
            <Text>{profile.bio}</Text>
          </DetailSection>
        ) : null}
        {(profile.interests?.length ?? 0) > 0 ? (
          <DetailSection title={t('profileCard.interestsTitle')}>
            <View className="flex-row flex-wrap gap-2">
              {profile.interests?.map((key) => (
                <View key={key} className="rounded-full border border-input px-3 py-1">
                  <Text className="text-sm">{t(`profile.interests.${key}`, { defaultValue: key })}</Text>
                </View>
              ))}
            </View>
          </DetailSection>
        ) : null}
        {lifestyleEntries(profile).length > 0 ? (
          <DetailSection title={t('profile.lifestyle.title')}>
            <LifestyleChips profile={profile} color={colors.muted} />
          </DetailSection>
        ) : null}
        {(spotify?.topArtists?.length ?? 0) > 0 ? (
          <DetailSection title={t('profileCard.topArtistsTitle')}>
            <ArtistGrid artists={spotify?.topArtists ?? []} />
          </DetailSection>
        ) : null}
        {spotify?.anthem ? (
          <DetailSection title={t('profileCard.anthemTitle')}>
            <TrackRow track={spotify.anthem} />
          </DetailSection>
        ) : null}
      </View>
    </View>
  );
}

/** Full profile as a sheet over the deck (or over the preview). */
export function ProfileSheet({
  profile,
  open,
  onClose,
}: {
  profile: CardProfile;
  open: boolean;
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <ScrollView contentContainerClassName="pb-10">
          <ProfileDetails profile={profile} />
        </ScrollView>
        <Pressable
          className="absolute right-4 top-4 size-10 items-center justify-center rounded-full bg-card shadow shadow-black/30"
          onPress={onClose}
          aria-label={t('common.close')}
          hitSlop={8}
        >
          <X size={20} color={colors.ink} />
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
