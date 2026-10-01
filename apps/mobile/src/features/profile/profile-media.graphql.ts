import { graphql } from '@/graphql';

/** PRO-150..154: the owner's profile video in any moderation status. */
export const MyVideoFields = graphql(`
  fragment MyVideoFields on ProfileVideoOutput {
    id
    url
    durationMs
    width
    height
    contentType
    sizeBytes
    moderationStatus
    rejectionReason
    createdAt
  }
`);

export const MyVideoQuery = graphql(`
  query MyVideo {
    myVideo {
      data {
        ...MyVideoFields
      }
    }
  }
`);

export const CreateVideoUploadMutation = graphql(`
  mutation CreateVideoUpload($input: CreateVideoUploadInput!) {
    createVideoUpload(input: $input) {
      data {
        uploadId
        uploadUrl
        expiresAt
      }
    }
  }
`);

export const ConfirmVideoUploadMutation = graphql(`
  mutation ConfirmVideoUpload($input: ConfirmVideoUploadInput!) {
    confirmVideoUpload(input: $input) {
      data {
        ...MyVideoFields
      }
    }
  }
`);

export const DeleteVideoMutation = graphql(`
  mutation DeleteVideo {
    deleteVideo
  }
`);

/** PRO-160..165: the connected Spotify account. */
export const SpotifyTrackFields = graphql(`
  fragment SpotifyTrackFields on SpotifyTrackOutput {
    id
    title
    artists
    imageUrl
    previewUrl
    spotifyUrl
  }
`);

export const MySpotifyFields = graphql(`
  fragment MySpotifyFields on MySpotify {
    displayName
    connectedAt
    topArtists {
      id
      name
      imageUrl
      spotifyUrl
    }
    anthem {
      ...SpotifyTrackFields
    }
  }
`);

export const MyConnectedAccountsQuery = graphql(`
  query MyConnectedAccounts {
    myConnectedAccounts {
      spotify {
        ...MySpotifyFields
      }
    }
  }
`);

export const ConnectSpotifyMutation = graphql(`
  mutation ConnectSpotify($input: ConnectSpotifyInput!) {
    connectSpotify(input: $input) {
      url
    }
  }
`);

export const DisconnectSpotifyMutation = graphql(`
  mutation DisconnectSpotify {
    disconnectSpotify
  }
`);

export const SpotifyTopTracksQuery = graphql(`
  query SpotifyTopTracks {
    spotifyTopTracks {
      ...SpotifyTrackFields
    }
  }
`);

export const SearchSpotifyTracksQuery = graphql(`
  query SearchSpotifyTracks($input: SearchSpotifyTracksInput!) {
    searchSpotifyTracks(input: $input) {
      ...SpotifyTrackFields
    }
  }
`);

export const SetSpotifyAnthemMutation = graphql(`
  mutation SetSpotifyAnthem($input: SetSpotifyAnthemInput!) {
    setSpotifyAnthem(input: $input) {
      ...MySpotifyFields
    }
  }
`);
