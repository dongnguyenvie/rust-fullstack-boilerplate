import { Ban, Flag, HeartCrack } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { Text } from '@/shared/ui/text';
import { COLORS } from '@/shared/theme/colors';

/** The match profile's menu: unmatch (MAT-30), report and block (SAF-1, SAF-9). */
export function MatchMenu({
  open,
  name,
  onClose,
  onUnmatch,
  onReport,
  onBlock,
}: {
  open: boolean;
  name: string;
  onClose: () => void;
  onUnmatch: () => void;
  onReport: () => void;
  onBlock: () => void;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet open={open} onClose={onClose} className="px-4">
      <Pressable
        className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
        onPress={onUnmatch}
      >
        <HeartCrack size={22} color={COLORS.pass} />
        <Text className="text-base font-semibold text-pass">{t('matches.profile.unmatch')}</Text>
      </Pressable>
      <Pressable
        className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
        onPress={onReport}
      >
        <Flag size={22} color={COLORS.pass} />
        <Text className="text-base font-semibold text-pass">{t('safety.menu.report', { name })}</Text>
      </Pressable>
      <Pressable
        className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
        onPress={onBlock}
      >
        <Ban size={22} color={COLORS.pass} />
        <Text className="text-base font-semibold text-pass">{t('safety.menu.block', { name })}</Text>
      </Pressable>
      <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
        <Text className="text-base text-muted-foreground">{t('common.cancel')}</Text>
      </Pressable>
    </BottomSheet>
  );
}
