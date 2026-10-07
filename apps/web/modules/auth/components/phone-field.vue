<script setup lang="ts">
import { useQuery } from 'villus';
import { PhoneCountriesDocument } from '~/graphql/graphql';

/** ACC-153: country picker (allowed countries only) next to the national-number input. */
const props = defineProps<{ id: string; invalid?: boolean; describedby?: string; placeholder?: string }>();
const phone = defineModel<string>('phone', { required: true });
const country = defineModel<string>('country', { required: true });

const { data } = useQuery({ query: PhoneCountriesDocument });
const countries = computed(() => data.value?.phoneCountries.countries ?? []);

watch(
  countries,
  (list) => {
    if (list.length && !list.some((item) => item.code === country.value)) country.value = list[0]!.code;
  },
  { immediate: true },
);
</script>

<template>
  <div class="flex items-center gap-2">
    <select
      v-model="country"
      :aria-label="$t('auth.phone.country')"
      :disabled="countries.length < 2"
      class="h-(--control-h-lg) rounded-[calc(var(--radius)-2px)] border-[1.5px] border-input bg-card px-3 text-[0.9375rem] font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20"
    >
      <option v-for="item in countries" :key="item.code" :value="item.code">{{ item.code }} +{{ item.dialCode }}</option>
    </select>
    <Input
      :id="props.id"
      v-model="phone"
      type="tel"
      inputmode="tel"
      autocomplete="tel-national"
      :placeholder="props.placeholder ?? $t('auth.phone.placeholder')"
      :aria-invalid="props.invalid"
      :aria-describedby="props.describedby"
      class="flex-1"
    />
  </div>
</template>
