import { Redirect } from 'expo-router';
import { useAuthRoute } from '@/features/auth';

const TARGET = {
  auth: '/(auth)/welcome',
  consent: '/(auth)/consent',
  onboarding: '/(onboarding)/onboarding',
  tabs: '/(tabs)/discover',
} as const;

export default function Index() {
  const route = useAuthRoute();
  if (route === 'loading') return null;
  return <Redirect href={TARGET[route]} />;
}
