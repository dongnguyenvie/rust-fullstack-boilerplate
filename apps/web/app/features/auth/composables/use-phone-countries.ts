import { useQuery } from 'villus';
import { PhoneCountriesDocument } from '~/graphql';
import { computed } from 'vue';

/** ACC-153: the countries the API sends SMS to, for the phone field's picker. */
export function usePhoneCountries() {
  const { data } = useQuery({ query: PhoneCountriesDocument });
  return { countries: computed(() => data.value?.phoneCountries.countries ?? []) };
}
