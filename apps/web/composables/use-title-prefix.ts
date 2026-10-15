import { storeToRefs } from 'pinia';

/** Text shown before every title, such as the unread count `(3)`; `''` for none (ENG-260). */
export function useTitlePrefix() {
  return storeToRefs(useAppStore()).titlePrefix;
}
