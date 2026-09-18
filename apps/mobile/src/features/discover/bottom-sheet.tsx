import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

/** A plain sheet from the bottom over a dimmed backdrop; tap outside to close. */
export function BottomSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} aria-label={t('discover.close')} />
        <SafeAreaView edges={['bottom']} className="rounded-t-card bg-background px-6 pb-4 pt-3">
          <View className="mb-4 h-1 w-10 self-center rounded-full bg-muted" />
          {children}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
