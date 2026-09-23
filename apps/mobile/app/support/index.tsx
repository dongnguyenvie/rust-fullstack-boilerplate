import { useLocalSearchParams } from 'expo-router';
import { isSupportCategory, SupportForm } from '@/features/support';

/** Contact support / Send feedback (APP-15, APP-16); `?category=FEEDBACK` preselects. */
export default function SupportScreen() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return <SupportForm initialCategory={isSupportCategory(category) ? category : undefined} />;
}
