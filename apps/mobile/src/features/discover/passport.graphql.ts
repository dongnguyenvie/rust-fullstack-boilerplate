import { graphql } from '@/graphql';

export const PlaceFields = graphql(`
  fragment PlaceFields on Place {
    id
    name
    countryCode
    countryName
  }
`);

export const PassportStatusFields = graphql(`
  fragment PassportStatusFields on PassportStatus {
    active {
      ...PlaceFields
    }
    setAt
    recent {
      ...PlaceFields
    }
    canUsePassport
  }
`);

export const MyPassportQuery = graphql(`
  query MyPassport {
    myPassport {
      ...PassportStatusFields
    }
  }
`);

export const SearchPlacesQuery = graphql(`
  query SearchPlaces($query: String!, $first: Int!) {
    searchPlaces(query: $query, first: $first) {
      ...PlaceFields
    }
  }
`);

export const SetPassportLocationMutation = graphql(`
  mutation SetPassportLocation($input: SetPassportLocationInput!) {
    setPassportLocation(input: $input) {
      ...PassportStatusFields
    }
  }
`);

export const ClearPassportMutation = graphql(`
  mutation ClearPassport {
    clearPassport {
      ...PassportStatusFields
    }
  }
`);
