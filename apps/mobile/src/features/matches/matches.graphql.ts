import { graphql } from '@/graphql';

/** The other member as a match, a celebration and a likes-you card show them (PublicProfile). */
export const MatchProfileFields = graphql(`
  fragment MatchProfileFields on PublicProfile {
    userId
    firstName
    age
    distanceKm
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
  }
`);

/** MAT-10: the "It's a match" payload, also one row of the match list. */
export const MatchFields = graphql(`
  fragment MatchFields on MatchOutput {
    id
    createdAt
    isSuperLike
    other {
      ...MatchProfileFields
    }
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
        other {
          ...MatchProfileFields
        }
      }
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
