import { Tabs } from 'expo-router';
import { Flame, Heart, MessageCircle, User } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { CallEvents } from '@/features/calls';
import { ChatEvents, unreadLabel, useConversations } from '@/features/chat';
import { MatchEvents, useMatches } from '@/features/matches';
import { COLORS } from '@/shared/theme/colors';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

const BADGE = {
  backgroundColor: COLORS.rose,
  color: COLORS.white,
  fontSize: 10,
  fontFamily: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Mockup `.tabbar`: labelled icons, plum when active, rose count badges. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const palette = useThemeColors();
  // CHA-20: unread messages over open conversations.
  const { unreadMessages } = useConversations();
  // New matches not opened yet, as far as the match list knows them.
  const newMatches = useMatches().items.filter((m) => m.isNew).length;
  return (
    <>
      <MatchEvents />
      <ChatEvents />
      <CallEvents />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: palette.accent,
          tabBarInactiveTintColor: palette.muted,
          tabBarLabelStyle: { fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold' },
          tabBarStyle: {
            backgroundColor: palette.surface,
            borderTopColor: palette.line,
            borderTopWidth: 1,
            elevation: 0,
          },
          tabBarBadgeStyle: BADGE,
        }}
      >
        <Tabs.Screen
          name="discover"
          options={{
            title: t('tabs.discover'),
            tabBarIcon: ({ color }) => <Flame size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="matches"
          options={{
            title: t('tabs.matches'),
            tabBarBadge: newMatches > 0 ? unreadLabel(newMatches) : undefined,
            tabBarIcon: ({ color }) => <Heart size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            title: t('tabs.chat'),
            tabBarBadge: unreadMessages > 0 ? unreadLabel(unreadMessages) : undefined,
            tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: t('tabs.profile'), tabBarIcon: ({ color }) => <User size={22} color={color} /> }}
        />
      </Tabs>
    </>
  );
}
