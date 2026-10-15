import {
  AdminAddBanEntryDocument,
  AdminBanEntriesDocument,
  AdminRemoveBanEntryDocument,
  BanEntryKind,
  type BanEntryFieldsFragment,
} from '~/graphql';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type BanEntryRow = BanEntryFieldsFragment;

const PAGE_SIZE = 50;

/** The identifier types an admin can add by hand (MOD-23); `google:<sub>` / `apple:<sub>` for a sign-in identity. */
export const BAN_ENTRY_KINDS = [BanEntryKind.EMAIL, BanEntryKind.PHONE, BanEntryKind.PROVIDER_SUBJECT] as const;

export interface BanEntryForm {
  kind: BanEntryKind;
  /** The raw identifier: sent once, hashed by the API, never stored or shown. */
  value: string;
  reason: string;
  note: string;
}

export function emptyBanEntryForm(): BanEntryForm {
  return { kind: BanEntryKind.EMAIL, value: '', reason: '', note: '' };
}

/** Ban list (moderation.md MOD-21..23): newest first, 50 per page; add by raw value, remove with a note. */
export function useBanList() {
  const rows = ref<BanEntryRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const saving = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminBanEntriesDocument, { input: { first: PAGE_SIZE, after: pages.after.value } });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminBanEntries.data;
    pages.received(result.data.adminBanEntries.pageInfo);
  }

  function reload() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  async function add(form: BanEntryForm): Promise<boolean> {
    saving.value = true;
    const result = await adminRequest(AdminAddBanEntryDocument, {
      input: { kind: form.kind, value: form.value.trim(), reason: form.reason, note: form.note.trim() },
    });
    saving.value = false;
    failure.value = result.failure;
    if (result.failure) return false;
    // A value already listed returns its original row (MOD-22): back to page 1 shows it in place.
    await reload();
    return true;
  }

  async function remove(row: BanEntryRow, note: string): Promise<boolean> {
    saving.value = true;
    const result = await adminRequest(AdminRemoveBanEntryDocument, { input: { id: row.id, note: note.trim() } });
    saving.value = false;
    failure.value = result.failure;
    if (result.failure) return false;
    await load();
    return true;
  }

  return { rows, loading, busy, saving, failure, pages, reload, goTo, add, remove };
}
