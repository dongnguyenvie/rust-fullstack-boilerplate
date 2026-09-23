import { Ban, Flag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';

const PASS = '#F06795';

/** Block and report as menu lines, for any bottom-sheet menu (SAF-1, SAF-9). */
export function SafetyMenuItems({ name, onBlock, onReport }: { name: string; onBlock: () => void; onReport: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Pressable className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent" onPress={onReport}>
        <Flag size={22} color={PASS} />
        <Text className="text-base font-semibold text-pass">{t('safety.menu.report', { name })}</Text>
      </Pressable>
      <Pressable className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent" onPress={onBlock}>
        <Ban size={22} color={PASS} />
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
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} aria-label={t('safety.menu.close')} />
        <SafeAreaView edges={['bottom']} className="rounded-t-card bg-background px-4 pb-4 pt-3">
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-muted" />
          {children}
          <SafetyMenuItems name={name} onBlock={onBlock} onReport={onReport} />
          <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
            <Text className="text-base text-muted-foreground">{t('safety.cancel')}</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Block and report as two quiet buttons at the end of a full profile (Discover's sheet). */
export function SafetyLinks({ name, onBlock, onReport }: { name: string; onBlock: () => void; onReport: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="mx-5 mt-6 gap-1 border-t border-border pt-4">
      <Pressable className="items-center py-3 active:opacity-70" onPress={onReport} role="button">
        <Text className="text-base font-semibold text-pass">{t('safety.menu.report', { name })}</Text>
      </Pressable>
      <Pressable className="items-center py-3 active:opacity-70" onPress={onBlock} role="button">
        <Text className="text-base font-semibold text-muted-foreground">{t('safety.menu.block', { name })}</Text>
      </Pressable>
    </View>
  );
}
