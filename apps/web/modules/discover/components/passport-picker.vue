<script setup lang="ts">
import { ErrorCode } from '@repo/core';
import { useDebounceFn } from '@vueuse/core';
import { Clock, LocateFixed, MapPin, Plane, Search } from 'lucide-vue-next';
import { getActiveClient, useMutation, useQuery, type Client } from 'villus';
import {
  ClearPassportDocument,
  MyPassportDocument,
  SearchPlacesDocument,
  SetPassportLocationDocument,
  type PassportStatusFieldsFragment,
  type PlaceFieldsFragment,
  type SearchPlacesQuery,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';

/**
 * DIS-117: the location chip on Discover ("My location" or the passport city) and
 * its dialog: search a city, pick a recent one, confirm, or go back home. Emits
 * `changed` once the passport moved so the page reloads the deck. Not entitled:
 * the "Get it in the app" dialog.
 */
const emit = defineEmits<{ changed: [] }>();

const QUERY_MIN = 2;
const SEARCH_FIRST = 15;

const client = getActiveClient() as Client;
const query = useQuery({ query: MyPassportDocument, cachePolicy: 'network-only' });
const setMutation = useMutation(SetPassportLocationDocument);
const clearMutation = useMutation(ClearPassportDocument);
const latest = ref<PassportStatusFieldsFragment | null>(null);
const passport = computed(() => latest.value ?? query.data.value?.myPassport.passport ?? null);
const saving = computed(() => setMutation.isFetching.value || clearMutation.isFetching.value);

const open = ref(false);
const upsellOpen = ref(false);
const text = ref('');
const places = ref<PlaceFieldsFragment[]>([]);
const searching = ref(false);
const picked = ref<PlaceFieldsFragment | null>(null);
const failure = ref<ApiFailure | null>(null);
const errorMessage = useErrorMessage('discover.passport');

const typed = computed(() => text.value.trim().length >= QUERY_MIN);
const rows = computed(() => (typed.value ? places.value : (passport.value?.recent ?? [])));

const search = useDebounceFn(async (q: string) => {
  const { data } = await client.executeQuery<SearchPlacesQuery>({
    query: SearchPlacesDocument,
    variables: { input: { query: q, first: SEARCH_FIRST } },
    cachePolicy: 'network-only',
  });
  if (q !== text.value.trim()) return;
  places.value = data?.searchPlaces.places ?? [];
  searching.value = false;
}, 250);

watch(text, (value) => {
  const q = value.trim();
  if (q.length < QUERY_MIN) {
    places.value = [];
    searching.value = false;
    return;
  }
  searching.value = true;
  void search(q);
});

function onChip() {
  const p = passport.value;
  if (p && !p.canUsePassport && !p.active) return void (upsellOpen.value = true);
  text.value = '';
  picked.value = null;
  failure.value = null;
  open.value = true;
}

async function apply(placeId: string | null) {
  failure.value = null;
  const result = placeId
    ? await setMutation.execute({ input: { placeId } })
    : await clearMutation.execute({});
  picked.value = null;
  if (result.error) {
    const refused = operationFailure(result.error);
    if (refused.code === ErrorCode.ENTITLEMENT_REQUIRED) {
      open.value = false;
      upsellOpen.value = true;
      return;
    }
    failure.value = refused;
    return;
  }
  const data = result.data as {
    setPassportLocation?: { passport: PassportStatusFieldsFragment };
    clearPassport?: { passport: PassportStatusFieldsFragment };
  } | null;
  latest.value = data?.setPassportLocation?.passport ?? data?.clearPassport?.passport ?? latest.value;
  open.value = false;
  emit('changed');
}
</script>

<template>
  <div v-if="passport">
    <Button
      variant="outline"
      size="sm"
      class="max-w-56 gap-2 rounded-full"
      :class="passport.active ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground' : 'text-primary'"
      :aria-label="$t('discover.passport.chipLabel')"
      @click="onChip"
    >
      <Plane v-if="passport.active" class="size-4 shrink-0" />
      <MapPin v-else class="size-4 shrink-0" />
      <span class="truncate">{{ passport.active ? passport.active.name : $t('discover.passport.myLocation') }}</span>
    </Button>

    <Dialog v-model:open="open">
      <DialogContent class="flex max-h-[90dvh] max-w-md flex-col gap-4 rounded-xl">
        <DialogHeader>
          <DialogTitle>{{ $t('discover.passport.title') }}</DialogTitle>
          <DialogDescription>{{ $t('discover.passport.body') }}</DialogDescription>
        </DialogHeader>

        <template v-if="picked">
          <div class="flex flex-col items-center gap-3 py-2 text-center">
            <Plane class="size-8 text-primary" />
            <p class="text-lg font-bold">{{ $t('discover.passport.confirm.title', { city: picked.name }) }}</p>
            <p class="text-sm text-muted-foreground">{{ $t('discover.passport.confirm.body', { city: picked.name }) }}</p>
          </div>
          <DialogFooter class="gap-2">
            <Button variant="outline" class="rounded-full" @click="picked = null">{{ $t('discover.passport.confirm.cancel') }}</Button>
            <Button class="rounded-full" :disabled="saving" @click="apply(picked.id)">{{ $t('discover.passport.confirm.go') }}</Button>
          </DialogFooter>
        </template>

        <template v-else>
          <div class="relative">
            <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              v-model="text"
              class="rounded-full pl-9"
              autocomplete="off"
              :placeholder="$t('discover.passport.searchPlaceholder')"
              :aria-label="$t('discover.passport.searchPlaceholder')"
            />
          </div>

          <button
            v-if="passport.active"
            type="button"
            class="flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors hover:bg-muted disabled:opacity-50"
            :disabled="saving"
            @click="apply(null)"
          >
            <LocateFixed class="size-5 shrink-0 text-primary" />
            <span class="flex flex-col">
              <span class="font-semibold text-primary">{{ $t('discover.passport.backHome') }}</span>
              <span class="text-sm text-muted-foreground">{{ $t('discover.passport.currently', { city: passport.active.name }) }}</span>
            </span>
          </button>

          <SharedFormError v-if="failure" :message="errorMessage(failure)" />

          <div class="min-h-24 overflow-y-auto">
            <p v-if="!typed && rows.length" class="pb-1 text-xs font-semibold text-muted-foreground uppercase">
              {{ $t('discover.passport.recent') }}
            </p>
            <ul v-if="rows.length" class="divide-y">
              <li v-for="place in rows" :key="place.id">
                <button
                  type="button"
                  class="flex w-full items-center gap-3 py-3 text-left hover:text-primary"
                  @click="place.id === passport.active?.id ? (open = false) : (picked = place)"
                >
                  <Plane v-if="typed" class="size-4 shrink-0 text-muted-foreground" />
                  <Clock v-else class="size-4 shrink-0 text-muted-foreground" />
                  <span class="flex flex-1 flex-col">
                    <span class="font-semibold">{{ place.name }}</span>
                    <span class="text-sm text-muted-foreground">{{ place.countryName }}</span>
                  </span>
                  <span v-if="place.id === passport.active?.id" class="text-sm text-primary">{{ $t('discover.passport.current') }}</span>
                </button>
              </li>
            </ul>
            <p v-else-if="typed && searching" class="pt-4 text-center text-sm text-muted-foreground">{{ $t('common.loading') }}</p>
            <p v-else-if="typed" class="pt-4 text-center text-sm text-muted-foreground">{{ $t('discover.passport.noResults') }}</p>
            <p v-else class="pt-4 text-center text-sm text-muted-foreground">{{ $t('discover.passport.hint') }}</p>
          </div>
        </template>
      </DialogContent>
    </Dialog>
    <SubscriptionsUpsellDialog v-model:open="upsellOpen" entry="passport" />
  </div>
</template>
