import { useLocalSearchParams } from 'expo-router';
import { StoreScreen } from '@/features/subscriptions';

export default function StoreRoute() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <StoreScreen kind={kind} />;
}
