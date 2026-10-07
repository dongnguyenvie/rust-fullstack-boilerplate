import { graphql } from '@/graphql';

export const SettingsMeQuery = graphql(`
  query SettingsMe {
    me {
      id
      email
      locale
    }
    myIdentities {
      id
      provider
      email
      phone
      createdAt
    }
  }
`);

export const UpdateLocaleMutation = graphql(`
  mutation UpdateLocale($input: UpdateLocaleInput!) {
    updateLocale(input: $input) {
      id
      locale
    }
  }
`);

export const RequestEmailChangeMutation = graphql(`
  mutation RequestEmailChange($input: RequestEmailChangeInput!) {
    requestEmailChange(input: $input) {
      expiresAt
      resendAvailableAt
    }
  }
`);

export const RequestPhoneChangeMutation = graphql(`
  mutation RequestPhoneChange($input: RequestPhoneChangeInput!) {
    requestPhoneChange(input: $input) {
      expiresAt
      resendAvailableAt
    }
  }
`);

export const ConfirmPhoneChangeMutation = graphql(`
  mutation ConfirmPhoneChange($input: ConfirmPhoneChangeInput!) {
    confirmPhoneChange(input: $input)
  }
`);

export const ConfirmEmailChangeMutation = graphql(`
  mutation ConfirmEmailChange($input: ConfirmEmailChangeInput!) {
    confirmEmailChange(input: $input)
  }
`);

export const LinkGoogleIdentityMutation = graphql(`
  mutation LinkGoogleIdentity($input: LinkGoogleIdentityInput!) {
    linkGoogleIdentity(input: $input) {
      id
      provider
      email
      phone
      createdAt
    }
  }
`);

export const LinkFacebookIdentityMutation = graphql(`
  mutation LinkFacebookIdentity($input: LinkFacebookIdentityInput!) {
    linkFacebookIdentity(input: $input) {
      id
      provider
      email
      phone
      createdAt
    }
  }
`);

export const LinkAppleIdentityMutation = graphql(`
  mutation LinkAppleIdentity($input: LinkAppleIdentityInput!) {
    linkAppleIdentity(input: $input) {
      id
      provider
      email
      phone
      createdAt
    }
  }
`);

export const UnlinkIdentityMutation = graphql(`
  mutation UnlinkIdentity($input: IdentityIdInput!) {
    unlinkIdentity(input: $input)
  }
`);

export const SignOutEverywhereMutation = graphql(`
  mutation SignOutEverywhere {
    signOutEverywhere {
      ok
    }
  }
`);

export const DeleteAccountMutation = graphql(`
  mutation DeleteAccount($input: DeleteAccountInput) {
    deleteAccount(input: $input) {
      deletedAt
      purgeAt
    }
  }
`);

export const MyDataExportQuery = graphql(`
  query MyDataExport {
    myDataExport {
      id
      status
      requestedAt
      readyAt
      expiresAt
    }
  }
`);

export const RequestDataExportMutation = graphql(`
  mutation RequestDataExport {
    requestDataExport {
      id
      status
      requestedAt
      readyAt
      expiresAt
    }
  }
`);

export const DownloadDataExportMutation = graphql(`
  mutation DownloadDataExport($id: ID!) {
    downloadDataExport(id: $id)
  }
`);
