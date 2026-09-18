import { Heart, RotateCcw, Star, X } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Direction } from './use-deck';

const REWIND = '#F5B748';
const PASS = '#F06795';
const SUPER_LIKE = '#3CA3E8';
const LIKE = '#21D07C';

/** Round buttons under the deck: rewind, pass, super like (with what is left today), like. */
export function ActionBar({
  onSwipe,
  onRewind,
  superLikesRemaining,
  rewinding,
  disabled,
  showRewind = true,
}: {
  onSwipe: (direction: Direction) => void;
  onRewind?: () => void;
  /** `null` = unlimited (DIS-36), `undefined` = not loaded yet. */
  superLikesRemaining?: number | null;
  rewinding?: boolean;
  disabled?: boolean;
  showRewind?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center justify-center gap-5">
      {showRewind ? (
        <Button variant="superLike" size="icon" onPress={onRewind} disabled={rewinding} accessibilityLabel={t('discover.rewind')}>
          {rewinding ? <ActivityIndicator color={REWIND} /> : <RotateCcw size={22} color={REWIND} />}
        </Button>
      ) : null}
      <Button variant="pass" size="action" onPress={() => onSwipe('left')} disabled={disabled} accessibilityLabel={t('discover.pass')}>
        <X size={32} color={PASS} />
      </Button>
      <View>
        <Button variant="superLike" size="icon" onPress={() => onSwipe('up')} disabled={disabled} accessibilityLabel={t('discover.superLike')}>
          <Star size={24} color={SUPER_LIKE} fill={superLikesRemaining === 0 ? 'transparent' : SUPER_LIKE} />
        </Button>
        {superLikesRemaining != null ? (
          <View
            className="absolute -right-1 -top-1 min-w-5 items-center rounded-full bg-super-like px-1"
            aria-label={t('discover.superLikesLeft', { count: superLikesRemaining })}
          >
            <Text className="text-xs font-bold text-white">{superLikesRemaining}</Text>
          </View>
        ) : null}
      </View>
      <Button variant="like" size="action" onPress={() => onSwipe('right')} disabled={disabled} accessibilityLabel={t('discover.like')}>
        <Heart size={32} color={LIKE} fill={LIKE} />
      </Button>
    </View>
  );
}
