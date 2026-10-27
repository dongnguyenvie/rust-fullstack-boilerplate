import { useVideoPlayer, VideoView } from 'expo-video';
import { View } from 'react-native';
import { cn } from '@/shared/utils/cn';

/**
 * PRO-154: a profile clip as it always plays: muted, looped, inline, autoplay, no controls
 * and no sound toggle. `width` / `height` give the aspect ratio before the first frame.
 */
export function LoopingVideo({
  url,
  width,
  height,
  className,
}: {
  url: string;
  width?: number | null;
  height?: number | null;
  className?: string;
}) {
  const player = useVideoPlayer(url, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  const aspectRatio = width && height ? Math.min(Math.max(width / height, 9 / 16), 16 / 9) : 3 / 4;
  return (
    <View className={cn('w-full overflow-hidden bg-muted', className)} style={{ aspectRatio }}>
      <VideoView
        player={player}
        style={{ flex: 1 }}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
        fullscreenOptions={{ enable: false }}
      />
    </View>
  );
}
