import { Ban, Flag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { Text } from '@/shared/ui/text';
import { COLORS } from '@/shared/theme/colors';

/** Block and report as menu lines, for any bottom-sheet menu (SAF-1, SAF-9). */
function SafetyMenuItems({
  name,
  onBlock,
  onReport,
}: {
  name: string;
  onBlock: () => void;
  onReport: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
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
    </>
  );
}

/** The chat header menu: block and report, after any lines the caller puts first. */
export function SafetyMenu({
  open,
  name,
  onClose,
  onBlock,
  onReport,
  children,
}: {
  open: boolean;
  name: string;
  onClose: () => void;
  onBlock: () => void;
  onReport: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet open={open} onClose={onClose} className="px-4">
      {children}
      <SafetyMenuItems name={name} onBlock={onBlock} onReport={onReport} />
      <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
        <Text className="text-base text-muted-foreground">{t('common.cancel')}</Text>
      </Pressable>
    </BottomSheet>
  );
}

/** Block and report as two quiet buttons at the end of a full profile (Discover's sheet). */
export function SafetyLinks({
  name,
  onBlock,
  onReport,
}: {
  name: string;
  onBlock: () => void;
  onReport: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="mx-5 mt-6 gap-1 border-t border-border pt-4">
      <Pressable className="items-center py-3 active:opacity-70" onPress={onReport} role="button">
        <Text className="text-base font-semibold text-pass">{t('safety.menu.report', { name })}</Text>
      </Pressable>
      <Pressable className="items-center py-3 active:opacity-70" onPress={onBlock} role="button">
        <Text className="text-base font-semibold text-muted-foreground">
          {t('safety.menu.block', { name })}
        </Text>
      </Pressable>
    </View>
  );
}
