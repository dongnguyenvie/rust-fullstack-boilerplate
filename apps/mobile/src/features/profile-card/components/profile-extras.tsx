import { promptText } from '@repo/core';
import { Image } from 'expo-image';
import { Music } from 'lucide-react-native';
import { Linking, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';
import type { CardSpotifyArtist, CardSpotifyTrack } from '../types';
import { ignoreError } from '@/core/observability';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

/** PRO-161: the profile shows the first 6 artists. */
const ARTISTS_SHOWN = 6;

const open = (url: string) => void Linking.openURL(url).catch(ignoreError('no app handles the link'));

/** PRO-143: question small, answer large. */
export function PromptCard({
  prompt,
  className,
}: {
  prompt: { key: string; answer: string };
  className?: string;
}) {
  const { i18n } = useTranslation();
  return (
    <View className={cn('gap-2 rounded-card bg-muted p-5', className)}>
      <Text className="text-sm font-semibold text-muted-foreground">
        {promptText(prompt.key, i18n.language)}
      </Text>
      <Text className="text-2xl font-bold leading-8">{prompt.answer}</Text>
    </View>
  );
}

/** Round artist image with its name; tapping opens the artist in Spotify. */
function ArtistBubble({ artist, onPress }: { artist: CardSpotifyArtist; onPress?: () => void }) {
  return (
    <Pressable
      className="w-20 items-center gap-1.5"
      onPress={onPress ?? (() => open(artist.spotifyUrl))}
      aria-label={artist.name}
    >
      <View className="aspect-square w-full overflow-hidden rounded-full bg-muted">
        {artist.imageUrl ? (
          <Image source={{ uri: artist.imageUrl }} style={{ flex: 1 }} contentFit="cover" />
        ) : null}
      </View>
      <Text className="text-center text-sm" numberOfLines={1}>
        {artist.name}
      </Text>
    </Pressable>
  );
}

/** Album art, title and artists; tapping opens the track in Spotify unless `onPress` is given. */
export function TrackRow({
  track,
  onPress,
  right,
}: {
  track: CardSpotifyTrack;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      className="flex-row items-center gap-3"
      onPress={onPress ?? (() => open(track.spotifyUrl))}
      aria-label={track.title}
    >
      <View className="size-14 items-center justify-center overflow-hidden rounded-md bg-muted">
        {track.imageUrl ? (
          <Image source={{ uri: track.imageUrl }} style={{ width: 56, height: 56 }} contentFit="cover" />
        ) : (
          <Music size={22} color={colors.muted} />
        )}
      </View>
      <View className="flex-1">
        <Text className="font-semibold" numberOfLines={1}>
          {track.title}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {(track.artists ?? []).join(', ')}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}

export function ArtistGrid({ artists }: { artists: CardSpotifyArtist[] }) {
  return (
    <View className="flex-row flex-wrap gap-4">
      {artists.slice(0, ARTISTS_SHOWN).map((artist) => (
        <ArtistBubble key={artist.id} artist={artist} />
      ))}
    </View>
  );
}
