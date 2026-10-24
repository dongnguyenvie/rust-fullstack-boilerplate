import { useLocalSearchParams } from 'expo-router';
import { PaywallScreen } from '@/features/subscriptions';

export default function PaywallRoute() {
  const { entry, tier } = useLocalSearchParams<{ entry?: string; tier?: string }>();
  return <PaywallScreen entry={entry} tier={tier} />;
}
