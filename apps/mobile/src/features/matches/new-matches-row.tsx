import { Image } from 'expo-image';
import { Heart, User } from 'lucide-react-native';
import { FlatList, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { likesCount } from './format';
import { useClient } from 'urql';
import { markMatchSeen, type Match } from './matches-store';

/** Leads the row: who liked me, with the count (MAT-26) over the first blurred preview. */
function LikesYouTile({ count, imageUrl, onPress }: { count: number | null; imageUrl?: string | null; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable className="w-20 items-center gap-1" onPress={onPress} aria-label={t('matches.likes.title')}>
      <View className="size-20 items-center justify-center overflow-hidden rounded-full border-2 border-[#F5B748] bg-[#F5B748]/15">
        {imageUrl ? <Image source={{ uri: imageUrl }} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" /> : null}
        <View className="size-10 items-center justify-center rounded-full bg-[#F5B748]">
          {count == null ? <Heart size={18} color="#FFFFFF" fill="#FFFFFF" /> : <Text className="font-extrabold text-white">{likesCount(count)}</Text>}
        </View>
      </View>
      <Text className="text-sm font-semibold" numberOfLines={1}>
        {t('matches.likes.tile')}
      </Text>
    </Pressable>
  );
}

function MatchAvatar({ match, onPress }: { match: Match; onPress: () => void }) {
  const { t } = useTranslation();
  const photo = match.other.photos[0]?.url;
  const client = useClient();
  const name = match.other.firstName ?? '';
  return (
    <Pressable
      className="w-20 items-center gap-1"
      onPress={() => {
        if (match.isNew) markMatchSeen(client, match.id);
        onPress();
      }}
      aria-label={name}
    >
      <View className={`size-20 overflow-hidden rounded-full border-2 ${match.isSuperLike ? 'border-super-like' : 'border-like'} bg-muted`}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        ) : (
          <View className="flex-1 items-center justify-center">
            <User size={32} color="#757E90" />
          </View>
        )}
      </View>
      {match.isNew ? <View className="absolute right-1 top-1 size-4 rounded-full border-2 border-background bg-brand" /> : null}
      {match.other.recentlyActive ? (
        <View
          className="absolute bottom-7 right-1 size-4 rounded-full border-2 border-background bg-like"
          aria-label={t('profileCard.recentlyActive')}
        />
      ) : null}
      <Text className="text-sm font-semibold" numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

type Item = { kind: 'likes' } | { kind: 'match'; match: Match } | { kind: 'skeleton'; key: number };

/** MAT-20 "New matches": a horizontal row of photos, newest first, led by the likes-you tile. */
export function NewMatchesRow({
  matches,
  loading,
  likes,
  onLikes,
  onMatch,
  onEndReached,
}: {
  matches: Match[];
  loading: boolean;
  likes: { count: number; imageUrl?: string | null } | null;
  onLikes: () => void;
  onMatch: (match: Match) => void;
  onEndReached: () => void;
}) {
  const items: Item[] = [
    { kind: 'likes' },
    ...(loading ? [0, 1, 2, 3].map((key) => ({ kind: 'skeleton' as const, key })) : matches.map((match) => ({ kind: 'match' as const, match }))),
  ];
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => (item.kind === 'match' ? item.match.id : item.kind === 'skeleton' ? `s${item.key}` : 'likes')}
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-3 px-5"
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => {
        if (item.kind === 'likes') return <LikesYouTile count={likes?.count ?? null} imageUrl={likes?.imageUrl} onPress={onLikes} />;
        if (item.kind === 'skeleton')
          return (
            <View className="w-20 items-center gap-1">
              <Skeleton className="size-20 rounded-full" />
              <Skeleton className="h-3 w-12" />
            </View>
          );
        return <MatchAvatar match={item.match} onPress={() => onMatch(item.match)} />;
      }}
    />
  );
}

