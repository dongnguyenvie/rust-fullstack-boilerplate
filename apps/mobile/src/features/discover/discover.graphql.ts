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
    prompts {
      key
      answer
    }
    video {
      id
      url
      durationMs
      width
      height
    }
    spotify {
      topArtists {
        id
        name
        imageUrl
        spotifyUrl
      }
      anthem {
        id
        title
        artists
        imageUrl
        spotifyUrl
      }
    }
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

/** DIS-131: the deck of one Explore theme (`EXPLORE_THEMES` key). */
export const ExploreDeckQuery = graphql(`
  query ExploreDeck($theme: String!, $first: Int!, $after: String) {
    exploreDeck(theme: $theme, first: $first, after: $after) {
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

/** DIS-125: today's Top Picks. */
export const TopPicksQuery = graphql(`
  query TopPicks {
    topPicks {
      cards {
        ...DeckCardFields
      }
      locked {
        imageUrl
      }
      total
      unlocked
      refreshesAt
      paused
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
        # MAT-66: the ring shows at once, before the list refetches.
        expiresAt
        canExtend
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
