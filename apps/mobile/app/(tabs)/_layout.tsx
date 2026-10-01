import { Tabs } from 'expo-router';
import { Flame, MessageCircle, Sparkles, User } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { CallEvents } from '@/features/calls';
import { ChatEvents, unreadLabel, useConversations } from '@/features/chat';
import { MatchEvents } from '@/features/matches';

const ACTIVE = '#7444C0';
const INACTIVE = '#757E90';

export default function TabsLayout() {
  const { t } = useTranslation();
  // CHA-20: unread messages over open conversations.
  const { unreadMessages } = useConversations();
  return (
    <>
      <MatchEvents />
      <ChatEvents />
      <CallEvents />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarActiveTintColor: ACTIVE,
          tabBarInactiveTintColor: INACTIVE,
          tabBarStyle: { height: 64, borderTopWidth: 0, elevation: 8 },
        }}
      >
        <Tabs.Screen name="discover" options={{ title: t('tabs.discover'), tabBarIcon: ({ color }) => <Flame size={28} color={color} /> }} />
        <Tabs.Screen name="matches" options={{ title: t('tabs.matches'), tabBarIcon: ({ color }) => <Sparkles size={28} color={color} /> }} />
        <Tabs.Screen
          name="chat"
          options={{
            title: t('tabs.chat'),
            tabBarBadge: unreadMessages > 0 ? unreadLabel(unreadMessages) : undefined,
            tabBarBadgeStyle: { backgroundColor: '#F06795' },
            tabBarIcon: ({ color }) => <MessageCircle size={28} color={color} />,
          }}
        />
        <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: ({ color }) => <User size={28} color={color} /> }} />
      </Tabs>
    </>
  );
}
