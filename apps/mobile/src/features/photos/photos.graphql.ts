import { graphql } from '@/graphql';

export const PhotoFields = graphql(`
  fragment PhotoFields on PhotoOutput {
    id
    url
    position
    width
    height
    moderationStatus
  }
`);

export const MyPhotosQuery = graphql(`
  query MyPhotos {
    myPhotos {
      data {
        ...PhotoFields
      }
    }
  }
`);

export const CreatePhotoUploadMutation = graphql(`
  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {
    createPhotoUpload(input: $input) {
      data {
        uploadId
        uploadUrl
      }
    }
  }
`);

export const ConfirmPhotoUploadMutation = graphql(`
  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {
    confirmPhotoUpload(input: $input) {
      data {
        ...PhotoFields
      }
    }
  }
`);

export const DeletePhotoMutation = graphql(`
  mutation DeletePhoto($input: PhotoIdInput!) {
    deletePhoto(input: $input)
  }
`);

export const ReorderPhotosMutation = graphql(`
  mutation ReorderPhotos($input: ReorderPhotosInput!) {
    reorderPhotos(input: $input) {
      data {
        ...PhotoFields
      }
    }
  }
`);
