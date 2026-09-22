import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { EllipsisVertical, MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery } from 'urql';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { readAuthError } from '@/features/auth';
import { closeConversation, useOpenMatchChat } from '@/features/chat';
import { Toast, useToast } from '@/features/discover';
import { findMatch, MatchMenu, MatchQuery, removeMatch, UnmatchDialog, UnmatchMutation, useMatches } from '@/features/matches';
import { nameAge, ProfileDetails } from '@/features/profile-card';

const BRAND = '#7444C0';

/** A match's full profile, from its avatar; the menu holds Unmatch (MAT-30). */
export default function MatchProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { refresh } = useMatches();
  const openChat = useOpenMatchChat();
  const listed = findMatch(matchId);
  const [fetched] = useQuery({ query: MatchQuery, variables: { id: matchId }, pause: !!listed });
  const [unmatchState, unmatch] = useMutation(UnmatchMutation);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const match = listed ?? fetched.data?.match;

  async function confirmUnmatch() {
    const { data, error } = await unmatch({ matchId });
    // NOT_FOUND: already ended (the other side, or another device); it is gone either way.
    if (data?.unmatch || (error && readAuthError(error).code === 'NOT_FOUND')) {
      removeMatch(matchId);
      closeConversation({ matchId });
      void refresh(true);
      router.back();
      return;
    }
    toast.show(t('matches.unmatch.failed'));
  }

  const header = (
    <Stack.Screen
      options={{
        title: match ? nameAge(match.other) : '',
        headerRight: () =>
          match ? (
            <Pressable onPress={() => setMenu(true)} hitSlop={10} aria-label={t('matches.profile.menu')} disabled={unmatchState.fetching}>
              {unmatchState.fetching ? <ActivityIndicator color={BRAND} /> : <EllipsisVertical size={22} color={BRAND} />}
            </Pressable>
          ) : null,
      }}
    />
  );

  if (!match) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background px-8">
        {header}
        {fetched.fetching || !fetched.error ? (
          <ActivityIndicator color={BRAND} />
        ) : (
          <>
            <Text className="text-center text-muted-foreground">{t('matches.profile.gone')}</Text>
            <Button variant="outline" onPress={() => router.back()}>
              <Text>{t('matches.profile.back')}</Text>
            </Button>
          </>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
      {header}
      <ScrollView contentContainerClassName="pb-28">
        <ProfileDetails profile={match.other} />
      </ScrollView>
      <View className="absolute inset-x-5 bottom-8">
        <Button onPress={() => void openChat(matchId, match.conversationId)}>
          <MessageCircle size={18} color="#FFFFFF" />
          <Text>{t('matches.profile.message')}</Text>
        </Button>
      </View>
      <Toast message={toast.message} />
      <MatchMenu
        open={menu}
        onClose={() => setMenu(false)}
        onUnmatch={() => {
          setMenu(false);
          setConfirm(true);
        }}
      />
      <UnmatchDialog open={confirm} name={match.other.firstName ?? ''} onOpenChange={setConfirm} onConfirm={() => void confirmUnmatch()} />
    </SafeAreaView>
  );
}
