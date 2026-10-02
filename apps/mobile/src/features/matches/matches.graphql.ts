import { graphql } from '@/graphql';

/** The other member as a match, a celebration and a likes-you card show them (PublicProfile). */
export const MatchProfileFields = graphql(`
  fragment MatchProfileFields on PublicProfile {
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

/** MAT-10: the "It's a match" payload, also one row of the match list. */
export const MatchFields = graphql(`
  fragment MatchFields on MatchOutput {
    id
    createdAt
    isSuperLike
    isNew
    expiresAt
    canExtend
    conversationId
    unreadCount
    lastMessage {
      id
    }
    other {
      ...MatchProfileFields
    }
  }
`);

/** MAT-12: matches I have not seen yet, newest first, for the replay on app open. */
export const UnseenMatchesQuery = graphql(`
  query UnseenMatches {
    unseenMatches {
      ...MatchFields
    }
  }
`);

export const MarkMatchSeenMutation = graphql(`
  mutation MarkMatchSeen($matchId: ID!) {
    markMatchSeen(matchId: $matchId)
  }
`);

export const MatchesQuery = graphql(`
  query Matches($first: Int!, $after: String) {
    matches(first: $first, after: $after) {
      items {
        ...MatchFields
      }
      nextCursor
    }
  }
`);

export const MatchQuery = graphql(`
  query Match($id: ID!) {
    match(id: $id) {
      ...MatchFields
    }
  }
`);

export const LikesYouQuery = graphql(`
  query LikesYou($first: Int!, $after: String) {
    likesYou(first: $first, after: $after) {
      count
      unlocked
      nextCursor
      previews {
        imageUrl
      }
      profiles {
        isSuperLike
        likedAt
        profile {
          ...MatchProfileFields
        }
      }
    }
  }
`);

/** Like or pass from the likes-you list: a normal swipe (MAT-28). */
export const LikesYouSwipeMutation = graphql(`
  mutation LikesYouSwipe($targetId: ID!, $action: SwipeAction!) {
    swipe(targetId: $targetId, action: $action) {
      swipe {
        id
      }
      match {
        id
        createdAt
        isSuperLike
        # MAT-66: the ring shows at once, before the list refetches.
        expiresAt
        canExtend
        conversationId
        other {
          ...MatchProfileFields
        }
      }
    }
  }
`);

/** MAT-64: one free 24-hour extension per match. */
export const ExtendMatchMutation = graphql(`
  mutation ExtendMatch($matchId: ID!) {
    extendMatch(matchId: $matchId) {
      id
      expiresAt
      canExtend
    }
  }
`);

export const UnmatchMutation = graphql(`
  mutation Unmatch($matchId: ID!) {
    unmatch(matchId: $matchId)
  }
`);

/** My first photo, for my side of the "It's a match" screen. */
export const MyMainPhotoQuery = graphql(`
  query MyMainPhoto {
    myPhotos {
      data {
        id
        url
      }
    }
  }
`);

export const MatchCreatedSubscription = graphql(`
  subscription MatchCreated {
    matchCreated {
      ...MatchFields
    }
  }
`);

export const MatchRemovedSubscription = graphql(`
  subscription MatchRemoved {
    matchRemoved {
      matchId
    }
  }
`);
