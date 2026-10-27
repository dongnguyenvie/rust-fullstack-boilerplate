import { Stack, useRouter } from 'expo-router';
import { Clock, EllipsisVertical, MessageCircle } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReportContext } from '@repo/core';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import { errorMessage } from '@/core/graphql';
import { useOpenMatchChat } from '@/features/chat';
import { useDialog } from '@/shared/components/confirm-dialog';
import { useToast } from '@/shared/components/toast';
import { expiryOf, formatExpiry } from '../expiry';
import { MatchMenu } from '../components/match-menu';
import { useExtendMatch, type MatchExpiry } from '../hooks/use-extend-match';
import { useMatchDetail } from '../hooks/use-match-detail';
import { useMinuteClock } from '../hooks/use-minute-clock';
import { useUnmatch } from '../hooks/use-unmatch';
import { nameAge, ProfileDetails } from '@/features/profile-card';
import { useSafetyFlow } from '@/features/safety';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { COLORS } from '@/shared/theme/colors';

/** A match's full profile, from its avatar; the menu holds Unmatch (MAT-30), Report and Block (SAF-1, SAF-9). */
export function MatchDetailScreen({ matchId }: { matchId: string }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const openChat = useOpenMatchChat();
  const detail = useMatchDetail(matchId);
  const { unmatch, pending: unmatching } = useUnmatch();
  const { extend, pending: extending } = useExtendMatch();
  /** MAT-64: my extend, shown at once even when the match came from `match(id)` rather than the list. */
  const [extended, setExtended] = useState<MatchExpiry | null>(null);
  const [menu, setMenu] = useState(false);
  const safety = useSafetyFlow({ onDone: () => router.back() });
  // The report also ends the match (`matchRemoved`); keep showing it until the confirmation closes.
  const held = useRef(detail.match);
  const match = detail.match ?? (safety.reporting ? held.current : undefined);
  if (match) held.current = match;
  const expiresAt = extended ? extended.expiresAt : match?.expiresAt;
  const canExtend = extended ? extended.canExtend : !!match?.canExtend;
  const now = useMinuteClock(!!expiresAt);
  const expiry = match ? expiryOf({ createdAt: match.createdAt, expiresAt }, now) : null;
  // SAF-3: once blocked the member is gone from every list; this screen leaves too.
  const target = match
    ? {
        userId: match.other.userId,
        matchId,
        conversationId: match.conversationId,
        name: match.other.firstName ?? '',
        context: ReportContext.MATCH,
      }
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
    const result = await unmatch(matchId);
    if (result.ok) return router.back();
    toast.show(errorMessage(t, 'matches', result.error));
  }

  async function extendMatch() {
    const result = await extend(matchId);
    if (result.ok) {
      setExtended(result.value);
      toast.show(t('matches.expiry.extended'));
      return;
    }
    // Already extended (maybe by the other member), a message landed, or it is due: the list refetches the truth.
    if (result.error.code === 'EXTEND_NOT_ALLOWED') {
      setExtended({ expiresAt, canExtend: false });
      toast.show(t('matches.expiry.notAllowed'));
      return;
    }
    // It ended meanwhile (expired, or the other side unmatched): it is gone either way.
    toast.show(
      result.error.code === 'NOT_FOUND'
        ? t('matches.profile.gone')
        : errorMessage(t, 'matches', result.error),
    );
  }

  const header = (
    <Stack.Screen
      options={{
        title: match ? nameAge(match.other) : '',
        headerRight: () =>
          match ? (
            <Pressable
              onPress={() => setMenu(true)}
              hitSlop={10}
              aria-label={t('matches.profile.menu')}
              disabled={unmatching || safety.pending}
            >
              {unmatching || safety.pending ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <EllipsisVertical size={22} color={colors.primary} />
              )}
            </Pressable>
          ) : null,
      }}
    />
  );

  if (!match) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background px-8">
        {header}
        {detail.loading || !detail.error ? (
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
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="pb-6"
      >
        <ProfileDetails profile={match.other} />
      </ScrollView>
      {/* Docked under the profile, not floating over it, so the name and job lines stay readable. */}
      <View className="gap-3 border-t border-border bg-background px-5 pb-4 pt-3">
        {expiry ? (
          // MAT-67: how long the match stays open, and the one free extend.
          <View className="flex-row items-center gap-3 rounded-card bg-muted px-4 py-3">
            <Clock size={18} color={expiry.soon ? COLORS.pass : colors.primary} />
            <Text
              className={`flex-1 font-semibold ${expiry.soon ? 'text-pass' : 'text-foreground'}`}
              numberOfLines={1}
            >
              {t('matches.expiry.in', { time: formatExpiry(expiry.left, t) })}
            </Text>
            {canExtend ? (
              <Button variant="outline" size="sm" onPress={() => void extendMatch()} disabled={extending}>
                {extending ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text>{t('matches.expiry.extend')}</Text>
                )}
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
          if (target) void safety.askBlock(target);
        }}
      />
      {safety.element}
    </SafeAreaView>
  );
}
