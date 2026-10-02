import { Pause, Play } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { durationLabel } from './format';
import type { ChatItem } from './use-conversation';
import { useVoicePlayer } from './voice-player';

const BRAND = '#7444C0';
/** Drawn when a voice note came without samples. */
const FLAT_WAVEFORM = Array.from({ length: 32 }, () => 12);
const BAR_MIN = 3;
const BAR_MAX = 26;

/**
 * CHA-83: play / pause, the waveform filling with progress, and the time left. Mine in
 * brand colour like a text bubble, theirs on muted.
 */
export function VoiceBubble({ item, waiting, voiceUrl }: { item: ChatItem; waiting: boolean; voiceUrl: (key: string) => Promise<string | null> }) {
  const { t } = useTranslation();
  const player = useVoicePlayer();
  const active = player.activeKey === item.key;
  const playing = active && player.playing;
  const durationMs = item.voiceDurationMs ?? (active ? player.durationMs : 0);
  const progress = active && durationMs > 0 ? Math.min(1, player.currentMs / durationMs) : 0;
  const remaining = active ? Math.max(0, durationMs - player.currentMs) : durationMs;
  const bars = item.voiceWaveform.length ? item.voiceWaveform : FLAT_WAVEFORM;
  const played = item.mine ? '#FFFFFF' : BRAND;
  const unplayed = item.mine ? 'rgba(255,255,255,0.45)' : 'rgba(116,68,192,0.3)';
  const Icon = playing ? Pause : Play;

  return (
    <View
      className={`flex-row items-center gap-3 rounded-3xl py-2 pl-2 pr-4 ${item.mine ? 'rounded-br-md bg-brand' : 'rounded-bl-md bg-muted'} ${waiting ? 'opacity-60' : ''}`}
    >
      <Pressable
        className={`size-9 items-center justify-center rounded-full ${item.mine ? 'bg-white/20' : 'bg-brand/15'}`}
        onPress={() => void player.toggle(item.key, () => voiceUrl(item.key))}
        disabled={!item.voiceUrl}
        hitSlop={6}
        aria-label={playing ? t('chat.pauseVoice') : t('chat.playVoice')}
      >
        <Icon size={18} color={played} fill={played} />
      </Pressable>
      <View className="h-7 flex-row items-center gap-0.5">
        {bars.map((value, i) => (
          <View
            key={i}
            style={{
              width: 2.5,
              borderRadius: 2,
              height: BAR_MIN + (Math.min(100, Math.max(0, value)) / 100) * (BAR_MAX - BAR_MIN),
              backgroundColor: (i + 0.5) / bars.length <= progress ? played : unplayed,
            }}
          />
        ))}
      </View>
      <Text className={`min-w-9 text-xs tabular-nums ${item.mine ? 'text-white' : 'text-muted-foreground'}`}>{durationLabel(remaining)}</Text>
    </View>
  );
}
