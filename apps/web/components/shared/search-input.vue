<script setup lang="ts">
import { Search } from 'lucide-vue-next';

/**
 * The search box, presentational only: icon + input + the focus-ring recipe
 * that three screens were carrying as an identical 45-character class string.
 *
 * Deliberately NO debounce inside — the timing semantics belong to the call
 * site (server round-trip protection vs client render smoothing differ), and
 * hiding them here would force a prop for every variation. Callers keep their
 * own `debounce(...)` + `onBeforeUnmount(cancel)` three-liner.
 */
const model = defineModel<string>({ required: true });

withDefaults(
  defineProps<{
    placeholder?: string;
    ariaLabel: string;
    /** `pill` matches the member app; `default` matches admin pages. */
    shape?: 'default' | 'pill';
  }>(),
  { shape: 'default' },
);
</script>

<template>
  <div class="relative">
    <Search
      class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
    />
    <input
      v-model="model"
      type="search"
      :placeholder="placeholder ?? $t('common.searchPlaceholder')"
      :aria-label="ariaLabel"
      class="h-9 w-56 border border-border bg-card pl-8 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      :class="shape === 'pill' ? 'rounded-full' : 'rounded-lg'"
    />
  </div>
</template>
