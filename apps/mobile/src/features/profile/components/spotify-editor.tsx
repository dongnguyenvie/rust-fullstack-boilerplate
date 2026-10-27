import { Check, Music, Search, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDialog } from '@/shared/components/confirm-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { Text } from '@/shared/ui/text';
import { ArtistGrid, TrackRow } from '@/features/profile-card';
import { errorMessage, type ApiError, type Result } from '@/core/graphql';
import { useSpotify } from '../hooks/use-spotify';
import { useSpotifyTracks } from '../hooks/use-spotify-tracks';

const SEARCH_DEBOUNCE_MS = 350;

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** PRO-162: the member's top tracks, or catalog search results while a query is typed. */
function AnthemPicker({
  open,
  currentId,
  onPick,
  onClose,
}: {
  open: boolean;
  currentId: string | null;
  onPick: (trackId: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  const searching = search.length > 0;
  const { tracks, loading, error } = useSpotifyTracks(open, search);

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <View className="gap-3 px-5 pb-2 pt-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-xl font-extrabold">{t('profile.edit.spotify.chooseAnthem')}</Text>
            <Pressable onPress={onClose} aria-label={t('common.close')} hitSlop={8}>
              <X size={22} color={colors.ink} />
            </Pressable>
          </View>
          <View className="justify-center">
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder={t('profile.edit.spotify.searchPlaceholder')}
              className="pl-11"
              autoCorrect={false}
            />
            <View className="absolute left-4" pointerEvents="none">
              <Search size={18} color={colors.muted} />
            </View>
          </View>
          <Text className="text-sm font-semibold uppercase text-muted-foreground">
            {searching ? t('profile.edit.spotify.searchResults') : t('profile.edit.spotify.topTracks')}
          </Text>
        </View>
        <ScrollView contentContainerClassName="gap-3 px-5 pb-10" keyboardShouldPersistTaps="handled">
          {loading && tracks.length === 0 ? <ActivityIndicator color={colors.primary} /> : null}
          {error && tracks.length === 0 ? (
            <Text className="text-pass">{t('profile.edit.spotify.errors.SPOTIFY_UNAVAILABLE')}</Text>
          ) : null}
          {!loading && !error && tracks.length === 0 ? (
            <Text className="text-muted-foreground">{t('profile.edit.spotify.noTracks')}</Text>
          ) : null}
          {tracks.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              onPress={() => onPick(track.id)}
              right={track.id === currentId ? <Check size={20} color={colors.primary} /> : null}
            />
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/**
 * PRO-166: Connect, or the top artists, the anthem picker and Disconnect. Every action
 * applies at once; `onMessage` shows the outcome of the connect flow.
 */
export function SpotifyEditor({ onMessage }: { onMessage: (text: string) => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { spotify, loading, pending, connect, disconnect, setAnthem } = useSpotify();
  const [error, setError] = useState<ApiError | null>(null);
  /** Runs one action; its failure shows under the controls. */
  const act = async <T,>(action: Promise<Result<T>>) => {
    setError(null);
    const result = await action;
    if (!result.ok) setError(result.error);
    return result;
  };
  const [picking, setPicking] = useState(false);
  const dialog = useDialog();

  async function startConnect() {
    const result = await act(connect());
    if (result.ok && result.value !== 'cancelled')
      onMessage(t(`profile.edit.spotify.result.${result.value}`));
  }

  const confirmDisconnect = async () => {
    const ok = await dialog.confirm({
      title: t('profile.edit.spotify.disconnectTitle'),
      body: t('profile.edit.spotify.disconnectBody'),
      confirmLabel: t('profile.edit.spotify.disconnect'),
      destructive: true,
    });
    if (ok) void act(disconnect());
  };

  if (loading) return <ActivityIndicator color={colors.primary} />;

  const errorText = error ? (
    <Text className="text-sm text-pass">{errorMessage(t, 'profile.edit.spotify', error)}</Text>
  ) : null;

  if (!spotify) {
    return (
      <View className="gap-3">
        <Text className="text-sm text-muted-foreground">{t('profile.edit.spotify.hint')}</Text>
        <Button variant="outline" onPress={() => void startConnect()} disabled={pending}>
          {pending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Music size={18} color={colors.primary} />
          )}
          <Text>{t('profile.edit.spotify.connect')}</Text>
        </Button>
        {errorText}
      </View>
    );
  }

  return (
    <View className="gap-4">
      {spotify.displayName ? (
        <Text className="text-sm text-muted-foreground">
          {t('profile.edit.spotify.connectedAs', { name: spotify.displayName })}
        </Text>
      ) : null}
      <View className="gap-2">
        <Text className="font-semibold">{t('profileCard.topArtistsTitle')}</Text>
        {spotify.topArtists.length > 0 ? (
          <ArtistGrid artists={spotify.topArtists} />
        ) : (
          <Text className="text-sm text-muted-foreground">{t('profile.edit.spotify.noArtists')}</Text>
        )}
      </View>
      <View className="gap-2">
        <Text className="font-semibold">{t('profileCard.anthemTitle')}</Text>
        {spotify.anthem ? (
          <TrackRow
            track={spotify.anthem}
            onPress={() => setPicking(true)}
            right={
              <Pressable
                onPress={() => void act(setAnthem(null))}
                disabled={pending}
                aria-label={t('profile.edit.spotify.clearAnthem')}
                hitSlop={8}
              >
                <X size={18} color={colors.muted} />
              </Pressable>
            }
          />
        ) : null}
        <Button variant="outline" size="sm" onPress={() => setPicking(true)} disabled={pending}>
          <Text>
            {spotify.anthem ? t('profile.edit.spotify.changeAnthem') : t('profile.edit.spotify.chooseAnthem')}
          </Text>
        </Button>
      </View>
      {errorText}
      <Button variant="ghost" size="sm" onPress={confirmDisconnect} disabled={pending}>
        <Text className="text-pass">{t('profile.edit.spotify.disconnect')}</Text>
      </Button>
      <AnthemPicker
        open={picking}
        currentId={spotify.anthem?.id ?? null}
        onClose={() => setPicking(false)}
        onPick={(trackId) => {
          setPicking(false);
          void act(setAnthem(trackId));
        }}
      />
    </View>
  );
}
