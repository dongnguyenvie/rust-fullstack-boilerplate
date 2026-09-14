import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-5 pb-2 pt-3">
        <Text className="text-3xl font-extrabold text-brand">{title}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 p-5">{children}</ScrollView>
    </SafeAreaView>
  );
}
