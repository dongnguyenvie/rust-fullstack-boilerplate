import { useLocalSearchParams } from 'expo-router';
import { ItsAMatchScreen } from '@/features/matches';

export default function ItsAMatchRoute() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  return <ItsAMatchScreen matchId={matchId} />;
}
