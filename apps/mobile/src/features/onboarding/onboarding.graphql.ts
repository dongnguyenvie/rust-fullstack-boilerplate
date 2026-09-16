import { graphql } from '@/graphql';

export const OnboardingMeFields = graphql(`
  fragment OnboardingMeFields on Me {
    id
    status
    firstName
    birthday
    birthdayConfirmedAt
    gender
    interestedIn
    onboarding {
      completed
      nextStep
    }
  }
`);

export const OnboardingMeQuery = graphql(`
  query OnboardingMe {
    me {
      ...OnboardingMeFields
    }
  }
`);

export const UpdateOnboardingMutation = graphql(`
  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {
    updateOnboarding(input: $input) {
      ...OnboardingMeFields
    }
  }
`);

export const ConfirmBirthdayMutation = graphql(`
  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {
    confirmBirthday(input: $input) {
      ...OnboardingMeFields
    }
  }
`);

export const UpdateLocationMutation = graphql(`
  mutation UpdateLocation($input: UpdateLocationInput!) {
    updateLocation(input: $input) {
      ...OnboardingMeFields
    }
  }
`);

export const CompleteOnboardingMutation = graphql(`
  mutation CompleteOnboarding {
    completeOnboarding {
      ...OnboardingMeFields
    }
  }
`);
