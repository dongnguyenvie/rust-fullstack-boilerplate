import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Clock, EllipsisVertical, MessageCircle } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery } from 'urql';
import { ReportContext } from '@repo/core';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage, readApiError } from '@/lib/graphql';
import { closeConversation, useOpenMatchChat } from '@/features/chat';
import { useDialog } from '@/components/confirm-dialog';
import { useToast } from '@/components/toast';
import { ExtendMatchDocument, MatchDocument, UnmatchDocument } from '@/graphql';
import { expiryOf, findMatch, formatExpiry, MatchMenu, patchMatch, removeMatch, useMatches, useMinuteClock } from '@/features/matches';
import { nameAge, ProfileDetails } from '@/features/profile-card';
import { useSafetyFlow } from '@/features/safety';
import { useThemeColors } from '@/lib/use-theme-colors';
import { COLORS } from '@/lib/colors';

/** A match's full profile, from its avatar; the menu holds Unmatch (MAT-30), Report and Block (SAF-1, SAF-9). */
export default function MatchProfileScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { refresh } = useMatches();
  const openChat = useOpenMatchChat();
  const listed = findMatch(matchId);
  const [fetched] = useQuery({ query: MatchDocument, variables: { input: { id: matchId } }, pause: !!listed });
  const [unmatchState, unmatch] = useMutation(UnmatchDocument);
  const [extendState, extend] = useMutation(ExtendMatchDocument);
  /** MAT-64: my extend, shown at once even when the match came from `match(id)` rather than the list. */
  const [extended, setExtended] = useState<{ expiresAt?: string | null; canExtend: boolean } | null>(null);
  const [menu, setMenu] = useState(false);
  const safety = useSafetyFlow({ onDone: () => router.back(), onError: toast.show });
  // The report also ends the match (`matchRemoved`); keep showing it until the confirmation closes.
  const held = useRef(listed ?? fetched.data?.match.match);
  const match = listed ?? fetched.data?.match.match ?? (safety.reporting ? held.current : undefined);
  if (match) held.current = match;
  const expiresAt = extended ? extended.expiresAt : match?.expiresAt;
  const canExtend = extended ? extended.canExtend : !!match?.canExtend;
  const now = useMinuteClock(!!expiresAt);
  const expiry = match ? expiryOf({ createdAt: match.createdAt, expiresAt }, now) : null;
  // SAF-3: once blocked the member is gone from every list; this screen leaves too.
  const target = match
    ? { userId: match.other.userId, matchId, conversationId: match.conversationId, name: match.other.firstName ?? '', context: ReportContext.MATCH }
    : null;

  /** MAT-30: unmatch only after a confirm. MAT-31: nothing tells the other member. */
  async function confirmUnmatch(name: string) {
    const confirmed = await dialog.confirm({
      title: t('matches.unmatch.title', { name }),
      body: t('matches.unmatch.body'),
      confirmLabel: t('matches.unmatch.confirm'),
      destructive: true,
    });
    if (!confirmed) return;
    const { data, error } = await unmatch({ input: { matchId } });
    // NOT_FOUND: already ended (the other side, or another device); it is gone either way.
    if (data?.unmatch.ok || (error && readApiError(error).code === 'NOT_FOUND')) {
      removeMatch(matchId);
      closeConversation({ matchId });
      void refresh(true);
      router.back();
      return;
    }
    toast.show(errorMessage(t, 'matches', readApiError(error)));
  }

  async function extendMatch() {
    const { data, error } = await extend({ input: { matchId } });
    if (data?.extendMatch) {
      const next = { expiresAt: data.extendMatch.match.expiresAt, canExtend: data.extendMatch.match.canExtend };
      setExtended(next);
      patchMatch(matchId, next);
      void refresh(true);
      toast.show(t('matches.expiry.extended'));
      return;
    }
    const code = readApiError(error).code;
    if (code === 'EXTEND_NOT_ALLOWED') {
      // Already extended (maybe by the other member), a message landed, or it is due: refetch the truth.
      setExtended({ expiresAt, canExtend: false });
      patchMatch(matchId, { canExtend: false });
      void refresh(true);
      toast.show(t('matches.expiry.notAllowed'));
      return;
    }
    if (code === 'NOT_FOUND') {
      // It ended meanwhile (expired, or the other side unmatched): it is gone either way.
      removeMatch(matchId);
      closeConversation({ matchId });
      void refresh(true);
      toast.show(t('matches.profile.gone'));
      return;
    }
    toast.show(errorMessage(t, 'matches', readApiError(error)));
  }

  const header = (
    <Stack.Screen
      options={{
        title: match ? nameAge(match.other) : '',
        headerRight: () =>
          match ? (
            <Pressable onPress={() => setMenu(true)} hitSlop={10} aria-label={t('matches.profile.menu')} disabled={unmatchState.fetching || safety.busy}>
              {unmatchState.fetching || safety.busy ? <ActivityIndicator color={colors.primary} /> : <EllipsisVertical size={22} color={colors.primary} />}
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
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <Text className="text-center text-muted-foreground">{t('matches.profile.gone')}</Text>
            <Button variant="outline" onPress={() => router.back()}>
              <Text>{t('common.back')}</Text>
            </Button>
          </>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
      {header}
      <ScrollView className="flex-1" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="pb-6">
        <ProfileDetails profile={match.other} />
      </ScrollView>
      {/* Docked under the profile, not floating over it, so the name and job lines stay readable. */}
      <View className="gap-3 border-t border-border bg-background px-5 pb-4 pt-3">
        {expiry ? (
          // MAT-67: how long the match stays open, and the one free extend.
          <View className="flex-row items-center gap-3 rounded-card bg-muted px-4 py-3">
            <Clock size={18} color={expiry.soon ? COLORS.pass : colors.primary} />
            <Text className={`flex-1 font-semibold ${expiry.soon ? 'text-pass' : 'text-foreground'}`} numberOfLines={1}>
              {t('matches.expiry.in', { time: formatExpiry(expiry.left, t) })}
            </Text>
            {canExtend ? (
              <Button variant="outline" size="sm" onPress={() => void extendMatch()} disabled={extendState.fetching}>
                {extendState.fetching ? <ActivityIndicator color={colors.primary} /> : <Text>{t('matches.expiry.extend')}</Text>}
              </Button>
            ) : null}
          </View>
        ) : null}
        <Button onPress={() => void openChat(matchId, match.conversationId)}>
          <MessageCircle size={18} color={COLORS.white} />
          <Text>{t('matches.profile.message')}</Text>
        </Button>
      </View>
      <MatchMenu
        open={menu}
        name={match.other.firstName ?? ''}
        onClose={() => setMenu(false)}
        onUnmatch={() => {
          setMenu(false);
          void confirmUnmatch(match.other.firstName ?? '');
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
      {safety.element}
    </SafeAreaView>
  );
}
