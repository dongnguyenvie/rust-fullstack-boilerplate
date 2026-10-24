import { useLocalSearchParams } from 'expo-router';
import { MatchDetailScreen } from '@/features/matches';

export default function MatchDetailRoute() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  return <MatchDetailScreen matchId={matchId} />;
}
