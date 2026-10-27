import { ChevronDown } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileDetails } from '@/features/profile-card';
import { SafetyLinks } from '@/features/safety';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { ActionBar } from './action-bar';
import type { Direction } from '../hooks/use-deck';
import type { DeckCard } from '../types';

/** The full profile of the top card (DIS-14) with pass / super like / like at the bottom, report and block at the end (SAF-1). */
export function DeckProfileSheet({
  card,
  onClose,
  onSwipe,
  onReport,
  onBlock,
  superLikesRemaining,
}: {
  card: DeckCard | null;
  onClose: () => void;
  onSwipe: (direction: Direction) => void;
  onReport: (card: DeckCard) => void;
  onBlock: (card: DeckCard) => void;
  superLikesRemaining?: number | null;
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
          {card ? (
            <>
              <ProfileDetails profile={card} />
              <SafetyLinks
                name={card.firstName ?? ''}
                onReport={() => onReport(card)}
                onBlock={() => onBlock(card)}
              />
            </>
          ) : null}
        </ScrollView>
        <Pressable
          className="absolute right-4 top-4 size-10 items-center justify-center rounded-full bg-card shadow shadow-black/30"
          onPress={onClose}
          aria-label={t('discover.closeProfile')}
          hitSlop={8}
        >
          <ChevronDown size={22} color={colors.ink} />
        </Pressable>
        <View className="absolute inset-x-0 bottom-10">
          <ActionBar onSwipe={onSwipe} superLikesRemaining={superLikesRemaining} showRewind={false} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
