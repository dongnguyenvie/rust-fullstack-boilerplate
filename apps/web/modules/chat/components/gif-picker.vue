<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { Search } from 'lucide-vue-next';
import { getActiveClient, type Client } from 'villus';
import { SearchGifsDocument, TrendingGifsDocument, type SearchGifsQuery, type TrendingGifsQuery } from '~/graphql';
import { GIF_PAGE, GIF_SEARCH_DEBOUNCE_MS, type ChatGif } from '../chat-types';

/**
 * The GIF picker (CHA-72, CHA-75): trending on open, a search debounced by
 * 400 ms (empty is trending again), a grid of animated GIFs at their own
 * aspect ratio, "Show more" while there is a next page, and the "Powered by
 * GIPHY" attribution the provider requires. A click picks and closes.
 */
const emit = defineEmits<{ pick: [gif: ChatGif] }>();
const open = defineModel<boolean>('open', { required: true });

const client = getActiveClient() as Client;
const { locale } = useI18n();

const query = ref('');
const items = ref<ChatGif[]>([]);
const nextCursor = ref<string | null>(null);
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
const loadingMore = ref(false);
/** Answers to a query the member has since changed are dropped. */
let requestId = 0;

async function fetchPage(after: string | null) {
  const search = query.value.trim().slice(0, 50);
  if (!search) {
    const { data, error } = await client.executeQuery<TrendingGifsQuery>({
      query: TrendingGifsDocument,
      variables: { input: { first: GIF_PAGE, after } },
    });
    return error || !data ? null : data.trendingGifs;
  }
  const { data, error } = await client.executeQuery<SearchGifsQuery>({
    query: SearchGifsDocument,
    variables: { input: { query: search, first: GIF_PAGE, after, locale: locale.value === 'vi' ? 'vi' : 'en' } },
  });
  return error || !data ? null : data.searchGifs;
}

async function reload() {
  const id = ++requestId;
  status.value = 'loading';
  const page = await fetchPage(null);
  if (id !== requestId) return;
  if (!page) {
    status.value = 'error';
    return;
  }
  items.value = page.data;
  nextCursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
  status.value = 'ready';
}

async function loadMore() {
  if (nextCursor.value === null || loadingMore.value) return;
  const id = requestId;
  loadingMore.value = true;
  const page = await fetchPage(nextCursor.value);
  loadingMore.value = false;
  if (id !== requestId || !page) return;
  const held = new Set(items.value.map((gif) => gif.id));
  items.value = [...items.value, ...page.data.filter((gif) => !held.has(gif.id))];
  nextCursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  query.value = '';
  void reload();
});
watchDebounced(query, () => open.value && void reload(), { debounce: GIF_SEARCH_DEBOUNCE_MS });

function pick(gif: ChatGif) {
  emit('pick', gif);
  open.value = false;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[85vh] max-w-lg flex-col gap-3 rounded-xl">
      <DialogHeader>
        <DialogTitle>{{ $t('chat.gif.title') }}</DialogTitle>
        <DialogDescription class="sr-only">{{ $t('chat.gif.description') }}</DialogDescription>
      </DialogHeader>
      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="query" class="rounded-full pl-9" maxlength="50" :placeholder="$t('chat.gif.search')" :aria-label="$t('chat.gif.search')" />
      </div>

      <div class="min-h-64 flex-1 overflow-y-auto">
        <div v-if="status === 'loading'" class="grid grid-cols-3 gap-1.5">
          <Skeleton v-for="n in 9" :key="n" class="aspect-square rounded-lg" />
        </div>
        <SharedLoadError v-else-if="status === 'error'" @retry="reload" />
        <p v-else-if="status === 'ready' && !items.length" class="py-16 text-center text-sm text-muted-foreground">{{ $t('chat.gif.empty') }}</p>
        <template v-else>
          <div class="columns-3 gap-1.5">
            <button
              v-for="gif in items"
              :key="gif.id"
              type="button"
              class="mb-1.5 block w-full overflow-hidden rounded-lg bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              :style="{ aspectRatio: `${gif.width} / ${gif.height}` }"
              :aria-label="gif.title || $t('chat.gif.send')"
              @click="pick(gif)"
            >
              <img :src="gif.url" alt="" class="size-full object-cover" loading="lazy" />
            </button>
          </div>
          <div v-if="nextCursor !== null" class="flex justify-center py-2">
            <Button variant="outline" size="sm" class="rounded-full" :disabled="loadingMore" @click="loadMore">
              {{ $t('chat.loadMore') }}
            </Button>
          </div>
        </template>
      </div>

      <p class="text-center text-xs font-semibold tracking-wide text-muted-foreground">{{ $t('chat.gif.attribution') }}</p>
    </DialogContent>
  </Dialog>
</template>
