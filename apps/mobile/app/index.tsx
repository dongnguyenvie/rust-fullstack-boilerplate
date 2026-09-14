import { Redirect } from 'expo-router';

// No session handling yet: always start at Welcome.
export default function Index() {
  return <Redirect href="/(auth)/welcome" />;
}
