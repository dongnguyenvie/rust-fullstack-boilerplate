import { graphql } from '@/graphql';

export const DeckCardFields = graphql(`
  fragment DeckCardFields on DeckCard {
    userId
    firstName
    age
    distanceKm
    passportPlace {
      id
      name
      countryName
    }
    gender
    photos {
      id
      url
    }
    bio
    interests
    jobTitle
    company
    school
    heightCm
    lookingFor
    smoking
    drinking
    workout
    pets
    diet
    zodiac
    religion
    recentlyActive
    verified
    superLikedYou
  }
`);

export const SwipeLimitsFields = graphql(`
  fragment SwipeLimitsFields on SwipeLimits {
    likesRemaining
    likesResetAt
    superLikesRemaining
    superLikesResetAt
    superLikesBalance
    canRewind
  }
`);

export const DiscoveryDeckQuery = graphql(`
  query DiscoveryDeck($first: Int!, $after: String) {
    discoveryDeck(first: $first, after: $after) {
      cards {
        ...DeckCardFields
      }
      nextCursor
      exhausted
      paused
      widened {
        distance
        age
      }
    }
  }
`);

export const SwipeLimitsQuery = graphql(`
  query SwipeLimits {
    swipeLimits {
      ...SwipeLimitsFields
    }
  }
`);

export const SwipeMutation = graphql(`
  mutation Swipe($targetId: ID!, $action: SwipeAction!) {
    swipe(targetId: $targetId, action: $action) {
      swipe {
        id
        targetId
        action
      }
      match {
        id
        createdAt
        isSuperLike
        other {
          ...MatchProfileFields
        }
      }
      limits {
        ...SwipeLimitsFields
      }
    }
  }
`);

export const RewindMutation = graphql(`
  mutation Rewind {
    rewind {
      swipe {
        id
        targetId
        action
      }
      limits {
        ...SwipeLimitsFields
      }
    }
  }
`);

export const BoostStatusFields = graphql(`
  fragment BoostStatusFields on BoostStatus {
    remaining
    monthlyAllowance
    balance
    resetsAt
    active {
      id
      startsAt
      endsAt
    }
    summary {
      id
      views
      likes
    }
  }
`);

export const MyBoostQuery = graphql(`
  query MyBoost {
    myBoost {
      ...BoostStatusFields
    }
  }
`);

export const ActivateBoostMutation = graphql(`
  mutation ActivateBoost {
    activateBoost {
      ...BoostStatusFields
    }
  }
`);

export const DismissBoostSummaryMutation = graphql(`
  mutation DismissBoostSummary($id: ID!) {
    dismissBoostSummary(id: $id) {
      ...BoostStatusFields
    }
  }
`);
