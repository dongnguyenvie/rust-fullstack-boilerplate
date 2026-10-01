import { useLocalSearchParams } from 'expo-router';
import { CallScreen } from '@/features/calls';

/** CHA-118..120: incoming, ringing and in-call, full screen over the app. */
export default function CallRoute() {
  const { callId } = useLocalSearchParams<{ callId: string }>();
  return <CallScreen key={callId} callId={callId} />;
}
