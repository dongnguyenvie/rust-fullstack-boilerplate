import { useQuery } from 'urql';
import { PhoneCountriesDocument } from '@/graphql';

/** ACC-151: the countries the picker offers; `VN` until the query answers. */
export function usePhoneCountries() {
  const [{ data }] = useQuery({ query: PhoneCountriesDocument, requestPolicy: 'cache-first' });
  return data?.phoneCountries.countries ?? [{ code: 'VN', dialCode: '84' }];
}
