import { graphql } from '@/graphql';

export const ProfileMeFields = graphql(`
  fragment ProfileMeFields on Me {
    id
    status
    firstName
    birthday
    gender
    interestedIn
  }
`);

export const MyProfileFields = graphql(`
  fragment MyProfileFields on MyProfile {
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
    prompts {
      key
      answer
    }
    showGender
    showRecentlyActive
    hideAge
    hideDistance
    canHideAgeDistance
    incognito
    canGoIncognito
    paused
    pausedAt
  }
`);

export const DiscoverySettingsFields = graphql(`
  fragment DiscoverySettingsFields on DiscoverySettingsOutput {
    maxDistanceKm
    ageMin
    ageMax
    showGenders
    widenWhenEmpty
  }
`);

export const MyProfileQuery = graphql(`
  query MyProfile {
    me {
      ...ProfileMeFields
    }
    myProfile {
      ...MyProfileFields
    }
  }
`);

export const UpdateProfileMutation = graphql(`
  mutation UpdateProfile($input: UpdateProfileInput!) {
    updateProfile(input: $input) {
      ...MyProfileFields
    }
  }
`);

export const PauseProfileMutation = graphql(`
  mutation PauseProfile {
    pauseProfile {
      ...MyProfileFields
    }
  }
`);

export const ResumeProfileMutation = graphql(`
  mutation ResumeProfile {
    resumeProfile {
      ...MyProfileFields
    }
  }
`);

export const MyDiscoverySettingsQuery = graphql(`
  query MyDiscoverySettings {
    myDiscoverySettings {
      ...DiscoverySettingsFields
    }
  }
`);

export const UpdateDiscoverySettingsMutation = graphql(`
  mutation UpdateDiscoverySettings($input: UpdateDiscoverySettingsInput!) {
    updateDiscoverySettings(input: $input) {
      ...DiscoverySettingsFields
    }
  }
`);

export const MyCardPreviewQuery = graphql(`
  query MyCardPreview {
    myCardPreview {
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
  }
`);
