import { redirectLink } from '@/features/notifications/links';

/** `heartflint://matches|chats|calls|discover|verification` links opened from outside the app (NTF-16, NTF-17, NTF-27). */
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return redirectLink(path);
}
