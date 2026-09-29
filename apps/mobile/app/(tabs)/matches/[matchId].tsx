import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { EllipsisVertical, MessageCircle } from 'lucide-react-native';
import { useRef, useState } from 'react';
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
import { useSafetyFlow } from '@/features/safety';

const BRAND = '#7444C0';

/** A match's full profile, from its avatar; the menu holds Unmatch (MAT-30), Report and Block (SAF-1, SAF-9). */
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
  const safety = useSafetyFlow({ onDone: () => router.back(), onError: toast.show });
  // The report also ends the match (`matchRemoved`); keep showing it until the confirmation closes.
  const held = useRef(listed ?? fetched.data?.match);
  const match = listed ?? fetched.data?.match ?? (safety.reporting ? held.current : undefined);
  if (match) held.current = match;
  // SAF-3: once blocked the member is gone from every list; this screen leaves too.
  const target = match
    ? { userId: match.other.userId, matchId, conversationId: match.conversationId, name: match.other.firstName ?? '', context: 'MATCH' as const }
    : null;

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
            <Pressable onPress={() => setMenu(true)} hitSlop={10} aria-label={t('matches.profile.menu')} disabled={unmatchState.fetching || safety.busy}>
              {unmatchState.fetching || safety.busy ? <ActivityIndicator color={BRAND} /> : <EllipsisVertical size={22} color={BRAND} />}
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
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="pb-28">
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
        name={match.other.firstName ?? ''}
        onClose={() => setMenu(false)}
        onUnmatch={() => {
          setMenu(false);
          setConfirm(true);
        }}
        onReport={() => {
          setMenu(false);
          if (target) safety.askReport(target);
        }}
        onBlock={() => {
          setMenu(false);
          if (target) safety.askBlock(target);
        }}
      />
      <UnmatchDialog open={confirm} name={match.other.firstName ?? ''} onOpenChange={setConfirm} onConfirm={() => void confirmUnmatch()} />
      {safety.element}
    </SafeAreaView>
  );
}
