import { ChevronDown, Heart, X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SwipeAction } from '@repo/core';
import { Button } from '@/shared/ui/button';
import { ProfileDetails } from '@/features/profile-card';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import type { LikeAction, LikeCard } from '../hooks/use-likes-you';
import { COLORS } from '@/shared/theme/colors';

/** A Gold member opens a liker (MAT-28): the full profile with pass and like at the bottom. */
export function LikeProfileSheet({
  card,
  onClose,
  onSwipe,
}: {
  card: LikeCard | null;
  onClose: () => void;
  onSwipe: (card: LikeCard, action: LikeAction) => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Modal
      visible={card !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <ScrollView contentContainerClassName="pb-36">
          {card ? <ProfileDetails profile={card.profile} /> : null}
        </ScrollView>
        <Pressable
          className="absolute right-4 top-4 size-10 items-center justify-center rounded-full bg-card shadow shadow-black/30"
          onPress={onClose}
          aria-label={t('common.close')}
          hitSlop={8}
        >
          <ChevronDown size={22} color={colors.ink} />
        </Pressable>
        {card ? (
          <View className="absolute inset-x-0 bottom-10 flex-row items-center justify-center gap-8">
            <Button
              variant="pass"
              size="action"
              onPress={() => onSwipe(card, SwipeAction.PASS)}
              accessibilityLabel={t('matches.likes.pass')}
            >
              <X size={32} color={COLORS.pass} />
            </Button>
            <Button
              variant="like"
              size="action"
              onPress={() => onSwipe(card, SwipeAction.LIKE)}
              accessibilityLabel={t('matches.likes.like')}
            >
              <Heart size={30} color={COLORS.like} fill={COLORS.like} />
            </Button>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
