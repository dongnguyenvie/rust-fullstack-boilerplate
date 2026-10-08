import { Redirect } from 'expo-router';
import { useAuthRoute } from '@/features/auth';
import { routes } from '@/lib/routes';

const TARGET = {
  auth: routes.welcome,
  consent: routes.consent,
  onboarding: routes.onboarding,
  tabs: routes.discover,
} as const;

export default function Index() {
  const route = useAuthRoute();
  if (route === 'loading') return null;
  return <Redirect href={TARGET[route]} />;
}
