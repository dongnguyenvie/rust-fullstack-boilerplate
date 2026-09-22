import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

/** A chat photo full screen on black; tap anywhere or the close button to leave. */
export function ImageViewer({ url, onClose }: { url: string | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={url !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-black">
        <Pressable className="flex-1" onPress={onClose} aria-label={t('chat.closePhoto')}>
          {url ? <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" /> : null}
        </Pressable>
        <SafeAreaView className="absolute right-0 top-0" edges={['top']}>
          <Pressable className="m-4 size-10 items-center justify-center rounded-full bg-white/20" onPress={onClose} hitSlop={8} aria-label={t('chat.closePhoto')}>
            <X size={22} color="#FFFFFF" />
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
