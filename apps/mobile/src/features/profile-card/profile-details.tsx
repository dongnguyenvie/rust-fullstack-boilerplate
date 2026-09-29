import { Briefcase, GraduationCap, MapPin, Plane, Ruler, Search, User, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { VerifiedBadge } from '@/features/verification/verified-badge';
import { locationLabel, nameAge, workLine } from './format';
import { LifestyleChips, lifestyleEntries } from './lifestyle-chips';
import { PhotoPager, RecentlyActive } from './profile-card';
import type { CardProfile } from './types';

const ICON = '#757E90';

function InfoRow({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <View className="flex-row items-center gap-3">
      {icon}
      <Text className="flex-1">{children}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold uppercase text-muted-foreground">{title}</Text>
      {children}
    </View>
  );
}

/** Everything a member shows (PRO-30..36, PRO-80), in the order the full profile lists it. */
export function ProfileDetails({ profile }: { profile: CardProfile }) {
  const { t } = useTranslation();
  const work = workLine(t, profile);
  const location = locationLabel(t, profile);

  return (
    <View className="gap-5">
      <PhotoPager photos={profile.photos} className="aspect-[3/4] w-full rounded-card" />
      <View className="gap-5 px-5">
        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <Text className="shrink text-3xl font-extrabold">{nameAge(profile)}</Text>
            <VerifiedBadge verified={profile.verified} size={26} />
          </View>
          <RecentlyActive profile={profile} textClassName="text-muted-foreground" />
        </View>
        <View className="gap-2">
          {work ? <InfoRow icon={<Briefcase size={18} color={ICON} />}>{work}</InfoRow> : null}
          {profile.school ? <InfoRow icon={<GraduationCap size={18} color={ICON} />}>{profile.school}</InfoRow> : null}
          {profile.gender ? <InfoRow icon={<User size={18} color={ICON} />}>{t(`onboarding.genders.${profile.gender}`)}</InfoRow> : null}
          {profile.heightCm ? <InfoRow icon={<Ruler size={18} color={ICON} />}>{t('profileCard.height', { cm: profile.heightCm })}</InfoRow> : null}
          {location ? (
            <InfoRow icon={location.away ? <Plane size={18} color={ICON} /> : <MapPin size={18} color={ICON} />}>{location.text}</InfoRow>
          ) : null}
        </View>
        {profile.lookingFor ? (
          <Section title={t('profileCard.lookingForTitle')}>
            <InfoRow icon={<Search size={18} color={ICON} />}>{t(`profileCard.lookingFor.${profile.lookingFor}`)}</InfoRow>
          </Section>
        ) : null}
        {profile.bio ? (
          <Section title={t('profileCard.aboutTitle', { name: profile.firstName ?? '' })}>
            <Text>{profile.bio}</Text>
          </Section>
        ) : null}
        {profile.interests.length > 0 ? (
          <Section title={t('profileCard.interestsTitle')}>
            <View className="flex-row flex-wrap gap-2">
              {profile.interests.map((key) => (
                <View key={key} className="rounded-full border border-input px-3 py-1">
                  <Text className="text-sm">{t(`interests.${key}`, { defaultValue: key })}</Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
        {lifestyleEntries(profile).length > 0 ? (
          <Section title={t('lifestyle.title')}>
            <LifestyleChips profile={profile} color={ICON} />
          </Section>
        ) : null}
      </View>
    </View>
  );
}

/** Full profile as a sheet over the deck (or over the preview). */
export function ProfileSheet({ profile, open, onClose }: { profile: CardProfile; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <ScrollView contentContainerClassName="pb-10">
          <ProfileDetails profile={profile} />
        </ScrollView>
        <Pressable
          className="absolute right-4 top-4 size-10 items-center justify-center rounded-full bg-white shadow shadow-black/30"
          onPress={onClose}
          aria-label={t('profileCard.close')}
          hitSlop={8}
        >
          <X size={20} color="#363636" />
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
