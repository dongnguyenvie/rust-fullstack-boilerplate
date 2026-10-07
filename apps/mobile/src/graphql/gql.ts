/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  query AppStatus($platform: DevicePlatform!, $version: String!) {\n    appStatus(platform: $platform, version: $version) {\n      forceUpdate\n      softUpdate\n      storeUrl\n      maintenance {\n        enabled\n        messageEn\n        messageVi\n        endsAt\n      }\n    }\n  }\n": typeof types.AppStatusDocument,
    "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n": typeof types.AuthPayloadFieldsFragmentDoc,
    "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n": typeof types.RequestEmailOtpDocument,
    "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": typeof types.VerifyEmailOtpDocument,
    "\n  mutation RequestPhoneOtp($input: RequestPhoneOtpInput!) {\n    requestPhoneOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n": typeof types.RequestPhoneOtpDocument,
    "\n  mutation VerifyPhoneOtp($input: VerifyPhoneOtpInput!) {\n    verifyPhoneOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": typeof types.VerifyPhoneOtpDocument,
    "\n  query PhoneCountries {\n    phoneCountries {\n      countries {\n        code\n        dialCode\n      }\n    }\n  }\n": typeof types.PhoneCountriesDocument,
    "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": typeof types.SignInWithGoogleDocument,
    "\n  mutation SignInWithFacebook($input: SignInWithFacebookInput!) {\n    signInWithFacebook(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": typeof types.SignInWithFacebookDocument,
    "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": typeof types.SignInWithAppleDocument,
    "\n  mutation AcceptConsent($input: AcceptConsentInput!) {\n    acceptConsent(input: $input) {\n      ok\n    }\n  }\n": typeof types.AcceptConsentDocument,
    "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n": typeof types.LegalDocumentVersionsDocument,
    "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": typeof types.RestoreAccountDocument,
    "\n  mutation SubmitBanAppeal($input: SubmitBanAppealInput!) {\n    submitBanAppeal(input: $input) {\n      id\n      status\n    }\n  }\n": typeof types.SubmitBanAppealDocument,
    "\n  fragment CallFields on Call {\n    id\n    conversationId\n    callerId\n    calleeId\n    status\n    endReason\n    outgoing\n    createdAt\n    answeredAt\n    endedAt\n    durationS\n    other {\n      userId\n      firstName\n      photos {\n        id\n        url\n      }\n    }\n  }\n": typeof types.CallFieldsFragmentDoc,
    "\n  fragment CallJoinFields on CallJoin {\n    provider\n    url\n    token\n    room\n    expiresAt\n  }\n": typeof types.CallJoinFieldsFragmentDoc,
    "\n  mutation SetVideoCalls($conversationId: ID!, $enabled: Boolean!) {\n    setVideoCalls(conversationId: $conversationId, enabled: $enabled) {\n      ...VideoCallSettingsFields\n    }\n  }\n": typeof types.SetVideoCallsDocument,
    "\n  mutation StartCall($conversationId: ID!) {\n    startCall(conversationId: $conversationId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": typeof types.StartCallDocument,
    "\n  mutation AnswerCall($callId: ID!) {\n    answerCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": typeof types.AnswerCallDocument,
    "\n  mutation DeclineCall($callId: ID!) {\n    declineCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n": typeof types.DeclineCallDocument,
    "\n  mutation EndCall($callId: ID!) {\n    endCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n": typeof types.EndCallDocument,
    "\n  mutation JoinCall($callId: ID!) {\n    joinCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": typeof types.JoinCallDocument,
    "\n  mutation KeepCallAlive($callId: ID!) {\n    keepCallAlive(callId: $callId)\n  }\n": typeof types.KeepCallAliveDocument,
    "\n  query ActiveCall {\n    activeCall {\n      ...CallFields\n    }\n  }\n": typeof types.ActiveCallDocument,
    "\n  subscription CallEvents {\n    callEvents {\n      type\n      conversationId\n      call {\n        ...CallFields\n      }\n      videoCalls {\n        ...VideoCallSettingsFields\n      }\n    }\n  }\n": typeof types.CallEventsDocument,
    "\n  fragment GifFields on Gif {\n    id\n    url\n    stillUrl\n    width\n    height\n    title\n  }\n": typeof types.GifFieldsFragmentDoc,
    "\n  fragment VideoCallSettingsFields on VideoCallSettings {\n    mine\n    theirs\n    unlocked\n  }\n": typeof types.VideoCallSettingsFieldsFragmentDoc,
    "\n  fragment ChatMessageFields on ChatMessage {\n    id\n    conversationId\n    clientMessageId\n    senderId\n    kind\n    text\n    photoUrl\n    gif {\n      ...GifFields\n    }\n    voiceUrl\n    voiceDurationMs\n    voiceWaveform\n    call {\n      id\n      status\n      durationS\n    }\n    unsentAt\n    unsendableUntil\n    mine\n    status\n    createdAt\n  }\n": typeof types.ChatMessageFieldsFragmentDoc,
    "\n  fragment ConversationFields on ChatConversation {\n    id\n    matchId\n    otherUserId\n    lastMessageAt\n    unreadCount\n    otherLastReadMessageId\n    videoCalls {\n      ...VideoCallSettingsFields\n    }\n    lastMessage {\n      ...ChatMessageFields\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n": typeof types.ConversationFieldsFragmentDoc,
    "\n  query Conversations($first: Int, $after: String) {\n    conversations(first: $first, after: $after) {\n      data {\n        ...ConversationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.ConversationsDocument,
    "\n  query Conversation($conversationId: ID!) {\n    conversation(conversationId: $conversationId) {\n      ...ConversationFields\n    }\n  }\n": typeof types.ConversationDocument,
    "\n  query Messages($conversationId: ID!, $first: Int, $before: ID, $after: ID) {\n    messages(conversationId: $conversationId, first: $first, before: $before, after: $after) {\n      data {\n        ...ChatMessageFields\n      }\n      pageInfo {\n        hasNextPage\n        hasPreviousPage\n      }\n    }\n  }\n": typeof types.MessagesDocument,
    "\n  query UnreadSummary {\n    unreadSummary {\n      conversations\n      messages\n    }\n  }\n": typeof types.UnreadSummaryDocument,
    "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...ChatMessageFields\n    }\n  }\n": typeof types.SendMessageDocument,
    "\n  query Icebreakers($conversationId: ID!, $locale: String) {\n    icebreakers(conversationId: $conversationId, locale: $locale) {\n      key\n      text\n    }\n  }\n": typeof types.IcebreakersDocument,
    "\n  mutation CreateChatPhotoUpload($input: CreateChatPhotoUploadInput!) {\n    createChatPhotoUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": typeof types.CreateChatPhotoUploadDocument,
    "\n  mutation CreateChatVoiceUpload($input: CreateChatVoiceUploadInput!) {\n    createChatVoiceUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": typeof types.CreateChatVoiceUploadDocument,
    "\n  mutation UnsendMessage($messageId: ID!) {\n    unsendMessage(messageId: $messageId) {\n      ...ChatMessageFields\n    }\n  }\n": typeof types.UnsendMessageDocument,
    "\n  query TrendingGifs($first: Int, $offset: Int) {\n    trendingGifs(first: $first, offset: $offset) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n": typeof types.TrendingGifsDocument,
    "\n  query SearchGifs($query: String!, $first: Int, $offset: Int, $locale: String) {\n    searchGifs(query: $query, first: $first, offset: $offset, locale: $locale) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n": typeof types.SearchGifsDocument,
    "\n  mutation MarkConversationRead($conversationId: ID!, $messageId: ID!) {\n    markConversationRead(conversationId: $conversationId, messageId: $messageId) {\n      conversationId\n      userId\n      lastReadMessageId\n    }\n  }\n": typeof types.MarkConversationReadDocument,
    "\n  mutation SetTyping($conversationId: ID!, $isTyping: Boolean!) {\n    setTyping(conversationId: $conversationId, isTyping: $isTyping)\n  }\n": typeof types.SetTypingDocument,
    "\n  subscription MessageAdded {\n    messageAdded {\n      ...ChatMessageFields\n    }\n  }\n": typeof types.MessageAddedDocument,
    "\n  subscription MessageUnsent {\n    messageUnsent {\n      ...ChatMessageFields\n    }\n  }\n": typeof types.MessageUnsentDocument,
    "\n  subscription TypingChanged($conversationId: ID!) {\n    typingChanged(conversationId: $conversationId) {\n      userId\n      isTyping\n    }\n  }\n": typeof types.TypingChangedDocument,
    "\n  subscription ConversationRead($conversationId: ID!) {\n    conversationRead(conversationId: $conversationId) {\n      userId\n      lastReadMessageId\n    }\n  }\n": typeof types.ConversationReadDocument,
    "\n  fragment DeckCardFields on DeckCard {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    superLikedYou\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n": typeof types.DeckCardFieldsFragmentDoc,
    "\n  fragment SwipeLimitsFields on SwipeLimits {\n    likesRemaining\n    likesResetAt\n    superLikesRemaining\n    superLikesResetAt\n    superLikesBalance\n    canRewind\n  }\n": typeof types.SwipeLimitsFieldsFragmentDoc,
    "\n  query DiscoveryDeck($first: Int!, $after: String) {\n    discoveryDeck(first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n": typeof types.DiscoveryDeckDocument,
    "\n  query ExploreDeck($theme: String!, $first: Int!, $after: String) {\n    exploreDeck(theme: $theme, first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n": typeof types.ExploreDeckDocument,
    "\n  query TopPicks {\n    topPicks {\n      cards {\n        ...DeckCardFields\n      }\n      locked {\n        imageUrl\n      }\n      total\n      unlocked\n      refreshesAt\n      paused\n    }\n  }\n": typeof types.TopPicksDocument,
    "\n  query SwipeLimits {\n    swipeLimits {\n      ...SwipeLimitsFields\n    }\n  }\n": typeof types.SwipeLimitsDocument,
    "\n  mutation Swipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n        targetId\n        action\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        other {\n          ...MatchProfileFields\n        }\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n": typeof types.SwipeDocument,
    "\n  mutation Rewind {\n    rewind {\n      swipe {\n        id\n        targetId\n        action\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n": typeof types.RewindDocument,
    "\n  fragment BoostStatusFields on BoostStatus {\n    remaining\n    monthlyAllowance\n    balance\n    resetsAt\n    active {\n      id\n      startsAt\n      endsAt\n    }\n    summary {\n      id\n      views\n      likes\n    }\n  }\n": typeof types.BoostStatusFieldsFragmentDoc,
    "\n  query MyBoost {\n    myBoost {\n      ...BoostStatusFields\n    }\n  }\n": typeof types.MyBoostDocument,
    "\n  mutation ActivateBoost {\n    activateBoost {\n      ...BoostStatusFields\n    }\n  }\n": typeof types.ActivateBoostDocument,
    "\n  mutation DismissBoostSummary($id: ID!) {\n    dismissBoostSummary(id: $id) {\n      ...BoostStatusFields\n    }\n  }\n": typeof types.DismissBoostSummaryDocument,
    "\n  fragment PlaceFields on Place {\n    id\n    name\n    countryCode\n    countryName\n  }\n": typeof types.PlaceFieldsFragmentDoc,
    "\n  fragment PassportStatusFields on PassportStatus {\n    active {\n      ...PlaceFields\n    }\n    setAt\n    recent {\n      ...PlaceFields\n    }\n    canUsePassport\n  }\n": typeof types.PassportStatusFieldsFragmentDoc,
    "\n  query MyPassport {\n    myPassport {\n      ...PassportStatusFields\n    }\n  }\n": typeof types.MyPassportDocument,
    "\n  query SearchPlaces($query: String!, $first: Int!) {\n    searchPlaces(query: $query, first: $first) {\n      ...PlaceFields\n    }\n  }\n": typeof types.SearchPlacesDocument,
    "\n  mutation SetPassportLocation($input: SetPassportLocationInput!) {\n    setPassportLocation(input: $input) {\n      ...PassportStatusFields\n    }\n  }\n": typeof types.SetPassportLocationDocument,
    "\n  mutation ClearPassport {\n    clearPassport {\n      ...PassportStatusFields\n    }\n  }\n": typeof types.ClearPassportDocument,
    "\n  query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n    legalDocument(type: $type, locale: $locale) {\n      id\n      type\n      locale\n      version\n      publishedAt\n      content\n    }\n  }\n": typeof types.LegalDocumentDocument,
    "\n  query LegalVersions {\n    legalDocumentVersions {\n      type\n      version\n      publishedAt\n    }\n  }\n": typeof types.LegalVersionsDocument,
    "\n  fragment MatchProfileFields on PublicProfile {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n": typeof types.MatchProfileFieldsFragmentDoc,
    "\n  fragment MatchFields on Match {\n    id\n    createdAt\n    isSuperLike\n    isNew\n    expiresAt\n    canExtend\n    conversationId\n    unreadCount\n    lastMessage {\n      id\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n": typeof types.MatchFieldsFragmentDoc,
    "\n  query UnseenMatches {\n    unseenMatches {\n      ...MatchFields\n    }\n  }\n": typeof types.UnseenMatchesDocument,
    "\n  mutation MarkMatchSeen($matchId: ID!) {\n    markMatchSeen(matchId: $matchId)\n  }\n": typeof types.MarkMatchSeenDocument,
    "\n  query Matches($first: Int!, $after: String) {\n    matches(first: $first, after: $after) {\n      items {\n        ...MatchFields\n      }\n      nextCursor\n    }\n  }\n": typeof types.MatchesDocument,
    "\n  query Match($id: ID!) {\n    match(id: $id) {\n      ...MatchFields\n    }\n  }\n": typeof types.MatchDocument,
    "\n  query LikesYou($first: Int!, $after: String) {\n    likesYou(first: $first, after: $after) {\n      count\n      unlocked\n      nextCursor\n      previews {\n        imageUrl\n      }\n      profiles {\n        isSuperLike\n        likedAt\n        profile {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n": typeof types.LikesYouDocument,
    "\n  mutation LikesYouSwipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        conversationId\n        other {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n": typeof types.LikesYouSwipeDocument,
    "\n  mutation ExtendMatch($matchId: ID!) {\n    extendMatch(matchId: $matchId) {\n      id\n      expiresAt\n      canExtend\n    }\n  }\n": typeof types.ExtendMatchDocument,
    "\n  mutation Unmatch($matchId: ID!) {\n    unmatch(matchId: $matchId)\n  }\n": typeof types.UnmatchDocument,
    "\n  query MyMainPhoto {\n    myPhotos {\n      data {\n        id\n        url\n      }\n    }\n  }\n": typeof types.MyMainPhotoDocument,
    "\n  subscription MatchCreated {\n    matchCreated {\n      ...MatchFields\n    }\n  }\n": typeof types.MatchCreatedDocument,
    "\n  subscription MatchRemoved {\n    matchRemoved {\n      matchId\n    }\n  }\n": typeof types.MatchRemovedDocument,
    "\n  mutation RegisterPushToken($token: String!, $deviceId: String!, $platform: DevicePlatform!) {\n    registerPushToken(token: $token, deviceId: $deviceId, platform: $platform)\n  }\n": typeof types.RegisterPushTokenDocument,
    "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n": typeof types.UnregisterPushTokenDocument,
    "\n  query NotificationPreferences {\n    notificationPreferences {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n": typeof types.NotificationPreferencesDocument,
    "\n  mutation UpdateNotificationPreferences($input: UpdateNotificationPreferencesInput!) {\n    updateNotificationPreferences(input: $input) {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n": typeof types.UpdateNotificationPreferencesDocument,
    "\n  query MarketingEmailConsent {\n    marketingEmailConsent {\n      optIn\n      changedAt\n    }\n  }\n": typeof types.MarketingEmailConsentDocument,
    "\n  mutation SetMarketingEmailOptIn($optIn: Boolean!, $source: MemberConsentSource!) {\n    setMarketingEmailOptIn(optIn: $optIn, source: $source) {\n      optIn\n      changedAt\n    }\n  }\n": typeof types.SetMarketingEmailOptInDocument,
    "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n": typeof types.OnboardingMeFieldsFragmentDoc,
    "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.OnboardingMeDocument,
    "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.UpdateOnboardingDocument,
    "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.ConfirmBirthdayDocument,
    "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.UpdateLocationDocument,
    "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n": typeof types.CompleteOnboardingDocument,
    "\n  fragment PhotoFields on Photo {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n": typeof types.PhotoFieldsFragmentDoc,
    "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": typeof types.MyPhotosDocument,
    "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n": typeof types.CreatePhotoUploadDocument,
    "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": typeof types.ConfirmPhotoUploadDocument,
    "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n": typeof types.DeletePhotoDocument,
    "\n  mutation ReorderPhotos($input: ReorderPhotosInput!) {\n    reorderPhotos(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": typeof types.ReorderPhotosDocument,
    "\n  fragment MyVideoFields on ProfileVideo {\n    id\n    url\n    durationMs\n    width\n    height\n    contentType\n    sizeBytes\n    moderationStatus\n    rejectionReason\n    createdAt\n  }\n": typeof types.MyVideoFieldsFragmentDoc,
    "\n  query MyVideo {\n    myVideo {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n": typeof types.MyVideoDocument,
    "\n  mutation CreateVideoUpload($input: CreateVideoUploadInput!) {\n    createVideoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n        expiresAt\n      }\n    }\n  }\n": typeof types.CreateVideoUploadDocument,
    "\n  mutation ConfirmVideoUpload($input: ConfirmVideoUploadInput!) {\n    confirmVideoUpload(input: $input) {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n": typeof types.ConfirmVideoUploadDocument,
    "\n  mutation DeleteVideo {\n    deleteVideo\n  }\n": typeof types.DeleteVideoDocument,
    "\n  fragment SpotifyTrackFields on SpotifyTrack {\n    id\n    title\n    artists\n    imageUrl\n    previewUrl\n    spotifyUrl\n  }\n": typeof types.SpotifyTrackFieldsFragmentDoc,
    "\n  fragment MySpotifyFields on MySpotify {\n    displayName\n    connectedAt\n    topArtists {\n      id\n      name\n      imageUrl\n      spotifyUrl\n    }\n    anthem {\n      ...SpotifyTrackFields\n    }\n  }\n": typeof types.MySpotifyFieldsFragmentDoc,
    "\n  query MyConnectedAccounts {\n    myConnectedAccounts {\n      spotify {\n        ...MySpotifyFields\n      }\n    }\n  }\n": typeof types.MyConnectedAccountsDocument,
    "\n  mutation ConnectSpotify($input: ConnectSpotifyInput!) {\n    connectSpotify(input: $input) {\n      url\n    }\n  }\n": typeof types.ConnectSpotifyDocument,
    "\n  mutation DisconnectSpotify {\n    disconnectSpotify\n  }\n": typeof types.DisconnectSpotifyDocument,
    "\n  query SpotifyTopTracks {\n    spotifyTopTracks {\n      ...SpotifyTrackFields\n    }\n  }\n": typeof types.SpotifyTopTracksDocument,
    "\n  query SearchSpotifyTracks($input: SearchSpotifyTracksInput!) {\n    searchSpotifyTracks(input: $input) {\n      ...SpotifyTrackFields\n    }\n  }\n": typeof types.SearchSpotifyTracksDocument,
    "\n  mutation SetSpotifyAnthem($input: SetSpotifyAnthemInput!) {\n    setSpotifyAnthem(input: $input) {\n      ...MySpotifyFields\n    }\n  }\n": typeof types.SetSpotifyAnthemDocument,
    "\n  fragment ProfileMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    gender\n    interestedIn\n  }\n": typeof types.ProfileMeFieldsFragmentDoc,
    "\n  fragment MyProfileFields on MyProfile {\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    prompts {\n      key\n      answer\n    }\n    showGender\n    showRecentlyActive\n    hideAge\n    hideDistance\n    canHideAgeDistance\n    incognito\n    canGoIncognito\n    paused\n    pausedAt\n  }\n": typeof types.MyProfileFieldsFragmentDoc,
    "\n  fragment DiscoverySettingsFields on DiscoverySettingsOutput {\n    maxDistanceKm\n    ageMin\n    ageMax\n    showGenders\n    widenWhenEmpty\n  }\n": typeof types.DiscoverySettingsFieldsFragmentDoc,
    "\n  query MyProfile {\n    me {\n      ...ProfileMeFields\n    }\n    myProfile {\n      ...MyProfileFields\n    }\n  }\n": typeof types.MyProfileDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...MyProfileFields\n    }\n  }\n": typeof types.UpdateProfileDocument,
    "\n  mutation PauseProfile {\n    pauseProfile {\n      ...MyProfileFields\n    }\n  }\n": typeof types.PauseProfileDocument,
    "\n  mutation ResumeProfile {\n    resumeProfile {\n      ...MyProfileFields\n    }\n  }\n": typeof types.ResumeProfileDocument,
    "\n  query MyDiscoverySettings {\n    myDiscoverySettings {\n      ...DiscoverySettingsFields\n    }\n  }\n": typeof types.MyDiscoverySettingsDocument,
    "\n  mutation UpdateDiscoverySettings($input: UpdateDiscoverySettingsInput!) {\n    updateDiscoverySettings(input: $input) {\n      ...DiscoverySettingsFields\n    }\n  }\n": typeof types.UpdateDiscoverySettingsDocument,
    "\n  query MyCardPreview {\n    myCardPreview {\n      userId\n      firstName\n      age\n      distanceKm\n      passportPlace {\n        id\n        name\n        countryName\n      }\n      gender\n      photos {\n        id\n        url\n      }\n      bio\n      interests\n      jobTitle\n      company\n      school\n      heightCm\n      lookingFor\n      smoking\n      drinking\n      workout\n      pets\n      diet\n      zodiac\n      religion\n      recentlyActive\n      verified\n      prompts {\n        key\n        answer\n      }\n      video {\n        id\n        url\n        durationMs\n        width\n        height\n      }\n      spotify {\n        topArtists {\n          id\n          name\n          imageUrl\n          spotifyUrl\n        }\n        anthem {\n          id\n          title\n          artists\n          imageUrl\n          spotifyUrl\n        }\n      }\n    }\n  }\n": typeof types.MyCardPreviewDocument,
    "\n  query ContactBlockConfig {\n    contactBlockConfig {\n      pepper\n      pepperVersion\n      maxHashes\n    }\n  }\n": typeof types.ContactBlockConfigDocument,
    "\n  query ContactBlocks {\n    contactBlocks {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n": typeof types.ContactBlocksDocument,
    "\n  mutation SyncContactBlocks($input: SyncContactBlocksInput!) {\n    syncContactBlocks(input: $input) {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n": typeof types.SyncContactBlocksDocument,
    "\n  mutation RemoveAllContactBlocks {\n    removeAllContactBlocks\n  }\n": typeof types.RemoveAllContactBlocksDocument,
    "\n  query MyModerationNotices {\n    myModerationNotices {\n      id\n      type\n      createdAt\n    }\n  }\n": typeof types.MyModerationNoticesDocument,
    "\n  mutation AcknowledgeModerationNotice($id: ID!) {\n    acknowledgeModerationNotice(id: $id)\n  }\n": typeof types.AcknowledgeModerationNoticeDocument,
    "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n": typeof types.BlockUserDocument,
    "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input)\n  }\n": typeof types.ReportUserDocument,
    "\n  query ReportableContacts {\n    reportableContacts {\n      userId\n      matchId\n      firstName\n      matchedAt\n      endedAt\n      photo {\n        id\n        url\n      }\n    }\n  }\n": typeof types.ReportableContactsDocument,
    "\n  mutation SignOut {\n    signOut {\n      ok\n    }\n  }\n": typeof types.SignOutDocument,
    "\n  mutation RefreshSession($input: RefreshSessionInput!) {\n    refreshSession(input: $input) {\n      session {\n        accessToken\n        refreshToken\n        needsConsent\n        user {\n          id\n          email\n          name\n          status\n        }\n      }\n    }\n  }\n": typeof types.RefreshSessionDocument,
    "\n  query SettingsMe {\n    me {\n      id\n      email\n      locale\n    }\n    myIdentities {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": typeof types.SettingsMeDocument,
    "\n  mutation UpdateLocale($input: UpdateLocaleInput!) {\n    updateLocale(input: $input) {\n      id\n      locale\n    }\n  }\n": typeof types.UpdateLocaleDocument,
    "\n  mutation RequestEmailChange($input: RequestEmailChangeInput!) {\n    requestEmailChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n": typeof types.RequestEmailChangeDocument,
    "\n  mutation RequestPhoneChange($input: RequestPhoneChangeInput!) {\n    requestPhoneChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n": typeof types.RequestPhoneChangeDocument,
    "\n  mutation ConfirmPhoneChange($input: ConfirmPhoneChangeInput!) {\n    confirmPhoneChange(input: $input)\n  }\n": typeof types.ConfirmPhoneChangeDocument,
    "\n  mutation ConfirmEmailChange($input: ConfirmEmailChangeInput!) {\n    confirmEmailChange(input: $input)\n  }\n": typeof types.ConfirmEmailChangeDocument,
    "\n  mutation LinkGoogleIdentity($input: LinkGoogleIdentityInput!) {\n    linkGoogleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": typeof types.LinkGoogleIdentityDocument,
    "\n  mutation LinkFacebookIdentity($input: LinkFacebookIdentityInput!) {\n    linkFacebookIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": typeof types.LinkFacebookIdentityDocument,
    "\n  mutation LinkAppleIdentity($input: LinkAppleIdentityInput!) {\n    linkAppleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": typeof types.LinkAppleIdentityDocument,
    "\n  mutation UnlinkIdentity($input: IdentityIdInput!) {\n    unlinkIdentity(input: $input)\n  }\n": typeof types.UnlinkIdentityDocument,
    "\n  mutation SignOutEverywhere {\n    signOutEverywhere {\n      ok\n    }\n  }\n": typeof types.SignOutEverywhereDocument,
    "\n  mutation DeleteAccount($input: DeleteAccountInput) {\n    deleteAccount(input: $input) {\n      deletedAt\n      purgeAt\n    }\n  }\n": typeof types.DeleteAccountDocument,
    "\n  query MyDataExport {\n    myDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n": typeof types.MyDataExportDocument,
    "\n  mutation RequestDataExport {\n    requestDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n": typeof types.RequestDataExportDocument,
    "\n  mutation DownloadDataExport($id: ID!) {\n    downloadDataExport(id: $id)\n  }\n": typeof types.DownloadDataExportDocument,
    "\n  query SubscriptionProducts {\n    subscriptionProducts {\n      productId\n      plan\n      periodMonths\n    }\n  }\n": typeof types.SubscriptionProductsDocument,
    "\n  query MySubscription {\n    mySubscription {\n      plan\n      status\n      store\n      expiresAt\n      willRenew\n      managementUrl\n      isTrial\n      source\n    }\n  }\n": typeof types.MySubscriptionDocument,
    "\n  mutation VerifyAppStorePurchase($signedTransaction: String!) {\n    verifyAppStorePurchase(signedTransaction: $signedTransaction) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": typeof types.VerifyAppStorePurchaseDocument,
    "\n  mutation VerifyPlayPurchase($productId: String!, $purchaseToken: String!) {\n    verifyPlayPurchase(productId: $productId, purchaseToken: $purchaseToken) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": typeof types.VerifyPlayPurchaseDocument,
    "\n  mutation RestorePurchases($input: RestorePurchasesInput!) {\n    restorePurchases(input: $input) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": typeof types.RestorePurchasesDocument,
    "\n  mutation RedeemPromoCode($code: String!) {\n    redeemPromoCode(code: $code) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": typeof types.RedeemPromoCodeDocument,
    "\n  query MyInvite {\n    myInvite {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n": typeof types.MyInviteDocument,
    "\n  mutation ApplyInviteCode($code: String!) {\n    applyInviteCode(code: $code) {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n": typeof types.ApplyInviteCodeDocument,
    "\n  query ConsumableProducts {\n    consumableProducts {\n      productId\n      kind\n      quantity\n    }\n  }\n": typeof types.ConsumableProductsDocument,
    "\n  query MyBalances {\n    myBalances {\n      superLikes\n      boosts\n    }\n  }\n": typeof types.MyBalancesDocument,
    "\n  mutation VerifyAppStoreConsumable($signedTransaction: String!) {\n    verifyAppStoreConsumable(signedTransaction: $signedTransaction) {\n      superLikes\n      boosts\n    }\n  }\n": typeof types.VerifyAppStoreConsumableDocument,
    "\n  mutation VerifyPlayConsumable($productId: String!, $purchaseToken: String!) {\n    verifyPlayConsumable(productId: $productId, purchaseToken: $purchaseToken) {\n      superLikes\n      boosts\n    }\n  }\n": typeof types.VerifyPlayConsumableDocument,
    "\n  mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n    submitSupportRequest(input: $input) {\n      id\n      category\n      createdAt\n    }\n  }\n": typeof types.SubmitSupportRequestDocument,
    "\n  mutation CreateSupportScreenshotUpload($input: CreatePresignedUploadInput!) {\n    createSupportScreenshotUpload(input: $input) {\n      data {\n        uploadUrl\n        file {\n          id\n        }\n      }\n    }\n  }\n": typeof types.CreateSupportScreenshotUploadDocument,
    "\n  mutation ConfirmSupportScreenshot($input: FileIdInput!) {\n    confirmSupportScreenshotUpload(input: $input) {\n      data {\n        id\n        status\n      }\n    }\n  }\n": typeof types.ConfirmSupportScreenshotDocument,
    "\n  query MyVerification {\n    myVerification {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n": typeof types.MyVerificationDocument,
    "\n  mutation StartVerification {\n    startVerification {\n      id\n      pose\n    }\n  }\n": typeof types.StartVerificationDocument,
    "\n  mutation CreateVerificationUpload($input: CreateVerificationUploadInput!) {\n    createVerificationUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": typeof types.CreateVerificationUploadDocument,
    "\n  mutation SubmitVerification($requestId: ID!) {\n    submitVerification(requestId: $requestId) {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n": typeof types.SubmitVerificationDocument,
};
const documents: Documents = {
    "\n  query AppStatus($platform: DevicePlatform!, $version: String!) {\n    appStatus(platform: $platform, version: $version) {\n      forceUpdate\n      softUpdate\n      storeUrl\n      maintenance {\n        enabled\n        messageEn\n        messageVi\n        endsAt\n      }\n    }\n  }\n": types.AppStatusDocument,
    "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n": types.AuthPayloadFieldsFragmentDoc,
    "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n": types.RequestEmailOtpDocument,
    "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": types.VerifyEmailOtpDocument,
    "\n  mutation RequestPhoneOtp($input: RequestPhoneOtpInput!) {\n    requestPhoneOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n": types.RequestPhoneOtpDocument,
    "\n  mutation VerifyPhoneOtp($input: VerifyPhoneOtpInput!) {\n    verifyPhoneOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": types.VerifyPhoneOtpDocument,
    "\n  query PhoneCountries {\n    phoneCountries {\n      countries {\n        code\n        dialCode\n      }\n    }\n  }\n": types.PhoneCountriesDocument,
    "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": types.SignInWithGoogleDocument,
    "\n  mutation SignInWithFacebook($input: SignInWithFacebookInput!) {\n    signInWithFacebook(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": types.SignInWithFacebookDocument,
    "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n": types.SignInWithAppleDocument,
    "\n  mutation AcceptConsent($input: AcceptConsentInput!) {\n    acceptConsent(input: $input) {\n      ok\n    }\n  }\n": types.AcceptConsentDocument,
    "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n": types.LegalDocumentVersionsDocument,
    "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n": types.RestoreAccountDocument,
    "\n  mutation SubmitBanAppeal($input: SubmitBanAppealInput!) {\n    submitBanAppeal(input: $input) {\n      id\n      status\n    }\n  }\n": types.SubmitBanAppealDocument,
    "\n  fragment CallFields on Call {\n    id\n    conversationId\n    callerId\n    calleeId\n    status\n    endReason\n    outgoing\n    createdAt\n    answeredAt\n    endedAt\n    durationS\n    other {\n      userId\n      firstName\n      photos {\n        id\n        url\n      }\n    }\n  }\n": types.CallFieldsFragmentDoc,
    "\n  fragment CallJoinFields on CallJoin {\n    provider\n    url\n    token\n    room\n    expiresAt\n  }\n": types.CallJoinFieldsFragmentDoc,
    "\n  mutation SetVideoCalls($conversationId: ID!, $enabled: Boolean!) {\n    setVideoCalls(conversationId: $conversationId, enabled: $enabled) {\n      ...VideoCallSettingsFields\n    }\n  }\n": types.SetVideoCallsDocument,
    "\n  mutation StartCall($conversationId: ID!) {\n    startCall(conversationId: $conversationId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": types.StartCallDocument,
    "\n  mutation AnswerCall($callId: ID!) {\n    answerCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": types.AnswerCallDocument,
    "\n  mutation DeclineCall($callId: ID!) {\n    declineCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n": types.DeclineCallDocument,
    "\n  mutation EndCall($callId: ID!) {\n    endCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n": types.EndCallDocument,
    "\n  mutation JoinCall($callId: ID!) {\n    joinCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n": types.JoinCallDocument,
    "\n  mutation KeepCallAlive($callId: ID!) {\n    keepCallAlive(callId: $callId)\n  }\n": types.KeepCallAliveDocument,
    "\n  query ActiveCall {\n    activeCall {\n      ...CallFields\n    }\n  }\n": types.ActiveCallDocument,
    "\n  subscription CallEvents {\n    callEvents {\n      type\n      conversationId\n      call {\n        ...CallFields\n      }\n      videoCalls {\n        ...VideoCallSettingsFields\n      }\n    }\n  }\n": types.CallEventsDocument,
    "\n  fragment GifFields on Gif {\n    id\n    url\n    stillUrl\n    width\n    height\n    title\n  }\n": types.GifFieldsFragmentDoc,
    "\n  fragment VideoCallSettingsFields on VideoCallSettings {\n    mine\n    theirs\n    unlocked\n  }\n": types.VideoCallSettingsFieldsFragmentDoc,
    "\n  fragment ChatMessageFields on ChatMessage {\n    id\n    conversationId\n    clientMessageId\n    senderId\n    kind\n    text\n    photoUrl\n    gif {\n      ...GifFields\n    }\n    voiceUrl\n    voiceDurationMs\n    voiceWaveform\n    call {\n      id\n      status\n      durationS\n    }\n    unsentAt\n    unsendableUntil\n    mine\n    status\n    createdAt\n  }\n": types.ChatMessageFieldsFragmentDoc,
    "\n  fragment ConversationFields on ChatConversation {\n    id\n    matchId\n    otherUserId\n    lastMessageAt\n    unreadCount\n    otherLastReadMessageId\n    videoCalls {\n      ...VideoCallSettingsFields\n    }\n    lastMessage {\n      ...ChatMessageFields\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n": types.ConversationFieldsFragmentDoc,
    "\n  query Conversations($first: Int, $after: String) {\n    conversations(first: $first, after: $after) {\n      data {\n        ...ConversationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.ConversationsDocument,
    "\n  query Conversation($conversationId: ID!) {\n    conversation(conversationId: $conversationId) {\n      ...ConversationFields\n    }\n  }\n": types.ConversationDocument,
    "\n  query Messages($conversationId: ID!, $first: Int, $before: ID, $after: ID) {\n    messages(conversationId: $conversationId, first: $first, before: $before, after: $after) {\n      data {\n        ...ChatMessageFields\n      }\n      pageInfo {\n        hasNextPage\n        hasPreviousPage\n      }\n    }\n  }\n": types.MessagesDocument,
    "\n  query UnreadSummary {\n    unreadSummary {\n      conversations\n      messages\n    }\n  }\n": types.UnreadSummaryDocument,
    "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...ChatMessageFields\n    }\n  }\n": types.SendMessageDocument,
    "\n  query Icebreakers($conversationId: ID!, $locale: String) {\n    icebreakers(conversationId: $conversationId, locale: $locale) {\n      key\n      text\n    }\n  }\n": types.IcebreakersDocument,
    "\n  mutation CreateChatPhotoUpload($input: CreateChatPhotoUploadInput!) {\n    createChatPhotoUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": types.CreateChatPhotoUploadDocument,
    "\n  mutation CreateChatVoiceUpload($input: CreateChatVoiceUploadInput!) {\n    createChatVoiceUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": types.CreateChatVoiceUploadDocument,
    "\n  mutation UnsendMessage($messageId: ID!) {\n    unsendMessage(messageId: $messageId) {\n      ...ChatMessageFields\n    }\n  }\n": types.UnsendMessageDocument,
    "\n  query TrendingGifs($first: Int, $offset: Int) {\n    trendingGifs(first: $first, offset: $offset) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n": types.TrendingGifsDocument,
    "\n  query SearchGifs($query: String!, $first: Int, $offset: Int, $locale: String) {\n    searchGifs(query: $query, first: $first, offset: $offset, locale: $locale) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n": types.SearchGifsDocument,
    "\n  mutation MarkConversationRead($conversationId: ID!, $messageId: ID!) {\n    markConversationRead(conversationId: $conversationId, messageId: $messageId) {\n      conversationId\n      userId\n      lastReadMessageId\n    }\n  }\n": types.MarkConversationReadDocument,
    "\n  mutation SetTyping($conversationId: ID!, $isTyping: Boolean!) {\n    setTyping(conversationId: $conversationId, isTyping: $isTyping)\n  }\n": types.SetTypingDocument,
    "\n  subscription MessageAdded {\n    messageAdded {\n      ...ChatMessageFields\n    }\n  }\n": types.MessageAddedDocument,
    "\n  subscription MessageUnsent {\n    messageUnsent {\n      ...ChatMessageFields\n    }\n  }\n": types.MessageUnsentDocument,
    "\n  subscription TypingChanged($conversationId: ID!) {\n    typingChanged(conversationId: $conversationId) {\n      userId\n      isTyping\n    }\n  }\n": types.TypingChangedDocument,
    "\n  subscription ConversationRead($conversationId: ID!) {\n    conversationRead(conversationId: $conversationId) {\n      userId\n      lastReadMessageId\n    }\n  }\n": types.ConversationReadDocument,
    "\n  fragment DeckCardFields on DeckCard {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    superLikedYou\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n": types.DeckCardFieldsFragmentDoc,
    "\n  fragment SwipeLimitsFields on SwipeLimits {\n    likesRemaining\n    likesResetAt\n    superLikesRemaining\n    superLikesResetAt\n    superLikesBalance\n    canRewind\n  }\n": types.SwipeLimitsFieldsFragmentDoc,
    "\n  query DiscoveryDeck($first: Int!, $after: String) {\n    discoveryDeck(first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n": types.DiscoveryDeckDocument,
    "\n  query ExploreDeck($theme: String!, $first: Int!, $after: String) {\n    exploreDeck(theme: $theme, first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n": types.ExploreDeckDocument,
    "\n  query TopPicks {\n    topPicks {\n      cards {\n        ...DeckCardFields\n      }\n      locked {\n        imageUrl\n      }\n      total\n      unlocked\n      refreshesAt\n      paused\n    }\n  }\n": types.TopPicksDocument,
    "\n  query SwipeLimits {\n    swipeLimits {\n      ...SwipeLimitsFields\n    }\n  }\n": types.SwipeLimitsDocument,
    "\n  mutation Swipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n        targetId\n        action\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        other {\n          ...MatchProfileFields\n        }\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n": types.SwipeDocument,
    "\n  mutation Rewind {\n    rewind {\n      swipe {\n        id\n        targetId\n        action\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n": types.RewindDocument,
    "\n  fragment BoostStatusFields on BoostStatus {\n    remaining\n    monthlyAllowance\n    balance\n    resetsAt\n    active {\n      id\n      startsAt\n      endsAt\n    }\n    summary {\n      id\n      views\n      likes\n    }\n  }\n": types.BoostStatusFieldsFragmentDoc,
    "\n  query MyBoost {\n    myBoost {\n      ...BoostStatusFields\n    }\n  }\n": types.MyBoostDocument,
    "\n  mutation ActivateBoost {\n    activateBoost {\n      ...BoostStatusFields\n    }\n  }\n": types.ActivateBoostDocument,
    "\n  mutation DismissBoostSummary($id: ID!) {\n    dismissBoostSummary(id: $id) {\n      ...BoostStatusFields\n    }\n  }\n": types.DismissBoostSummaryDocument,
    "\n  fragment PlaceFields on Place {\n    id\n    name\n    countryCode\n    countryName\n  }\n": types.PlaceFieldsFragmentDoc,
    "\n  fragment PassportStatusFields on PassportStatus {\n    active {\n      ...PlaceFields\n    }\n    setAt\n    recent {\n      ...PlaceFields\n    }\n    canUsePassport\n  }\n": types.PassportStatusFieldsFragmentDoc,
    "\n  query MyPassport {\n    myPassport {\n      ...PassportStatusFields\n    }\n  }\n": types.MyPassportDocument,
    "\n  query SearchPlaces($query: String!, $first: Int!) {\n    searchPlaces(query: $query, first: $first) {\n      ...PlaceFields\n    }\n  }\n": types.SearchPlacesDocument,
    "\n  mutation SetPassportLocation($input: SetPassportLocationInput!) {\n    setPassportLocation(input: $input) {\n      ...PassportStatusFields\n    }\n  }\n": types.SetPassportLocationDocument,
    "\n  mutation ClearPassport {\n    clearPassport {\n      ...PassportStatusFields\n    }\n  }\n": types.ClearPassportDocument,
    "\n  query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n    legalDocument(type: $type, locale: $locale) {\n      id\n      type\n      locale\n      version\n      publishedAt\n      content\n    }\n  }\n": types.LegalDocumentDocument,
    "\n  query LegalVersions {\n    legalDocumentVersions {\n      type\n      version\n      publishedAt\n    }\n  }\n": types.LegalVersionsDocument,
    "\n  fragment MatchProfileFields on PublicProfile {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n": types.MatchProfileFieldsFragmentDoc,
    "\n  fragment MatchFields on Match {\n    id\n    createdAt\n    isSuperLike\n    isNew\n    expiresAt\n    canExtend\n    conversationId\n    unreadCount\n    lastMessage {\n      id\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n": types.MatchFieldsFragmentDoc,
    "\n  query UnseenMatches {\n    unseenMatches {\n      ...MatchFields\n    }\n  }\n": types.UnseenMatchesDocument,
    "\n  mutation MarkMatchSeen($matchId: ID!) {\n    markMatchSeen(matchId: $matchId)\n  }\n": types.MarkMatchSeenDocument,
    "\n  query Matches($first: Int!, $after: String) {\n    matches(first: $first, after: $after) {\n      items {\n        ...MatchFields\n      }\n      nextCursor\n    }\n  }\n": types.MatchesDocument,
    "\n  query Match($id: ID!) {\n    match(id: $id) {\n      ...MatchFields\n    }\n  }\n": types.MatchDocument,
    "\n  query LikesYou($first: Int!, $after: String) {\n    likesYou(first: $first, after: $after) {\n      count\n      unlocked\n      nextCursor\n      previews {\n        imageUrl\n      }\n      profiles {\n        isSuperLike\n        likedAt\n        profile {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n": types.LikesYouDocument,
    "\n  mutation LikesYouSwipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        conversationId\n        other {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n": types.LikesYouSwipeDocument,
    "\n  mutation ExtendMatch($matchId: ID!) {\n    extendMatch(matchId: $matchId) {\n      id\n      expiresAt\n      canExtend\n    }\n  }\n": types.ExtendMatchDocument,
    "\n  mutation Unmatch($matchId: ID!) {\n    unmatch(matchId: $matchId)\n  }\n": types.UnmatchDocument,
    "\n  query MyMainPhoto {\n    myPhotos {\n      data {\n        id\n        url\n      }\n    }\n  }\n": types.MyMainPhotoDocument,
    "\n  subscription MatchCreated {\n    matchCreated {\n      ...MatchFields\n    }\n  }\n": types.MatchCreatedDocument,
    "\n  subscription MatchRemoved {\n    matchRemoved {\n      matchId\n    }\n  }\n": types.MatchRemovedDocument,
    "\n  mutation RegisterPushToken($token: String!, $deviceId: String!, $platform: DevicePlatform!) {\n    registerPushToken(token: $token, deviceId: $deviceId, platform: $platform)\n  }\n": types.RegisterPushTokenDocument,
    "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n": types.UnregisterPushTokenDocument,
    "\n  query NotificationPreferences {\n    notificationPreferences {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n": types.NotificationPreferencesDocument,
    "\n  mutation UpdateNotificationPreferences($input: UpdateNotificationPreferencesInput!) {\n    updateNotificationPreferences(input: $input) {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n": types.UpdateNotificationPreferencesDocument,
    "\n  query MarketingEmailConsent {\n    marketingEmailConsent {\n      optIn\n      changedAt\n    }\n  }\n": types.MarketingEmailConsentDocument,
    "\n  mutation SetMarketingEmailOptIn($optIn: Boolean!, $source: MemberConsentSource!) {\n    setMarketingEmailOptIn(optIn: $optIn, source: $source) {\n      optIn\n      changedAt\n    }\n  }\n": types.SetMarketingEmailOptInDocument,
    "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n": types.OnboardingMeFieldsFragmentDoc,
    "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n": types.OnboardingMeDocument,
    "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.UpdateOnboardingDocument,
    "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.ConfirmBirthdayDocument,
    "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n": types.UpdateLocationDocument,
    "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n": types.CompleteOnboardingDocument,
    "\n  fragment PhotoFields on Photo {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n": types.PhotoFieldsFragmentDoc,
    "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": types.MyPhotosDocument,
    "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n": types.CreatePhotoUploadDocument,
    "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": types.ConfirmPhotoUploadDocument,
    "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n": types.DeletePhotoDocument,
    "\n  mutation ReorderPhotos($input: ReorderPhotosInput!) {\n    reorderPhotos(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n": types.ReorderPhotosDocument,
    "\n  fragment MyVideoFields on ProfileVideo {\n    id\n    url\n    durationMs\n    width\n    height\n    contentType\n    sizeBytes\n    moderationStatus\n    rejectionReason\n    createdAt\n  }\n": types.MyVideoFieldsFragmentDoc,
    "\n  query MyVideo {\n    myVideo {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n": types.MyVideoDocument,
    "\n  mutation CreateVideoUpload($input: CreateVideoUploadInput!) {\n    createVideoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n        expiresAt\n      }\n    }\n  }\n": types.CreateVideoUploadDocument,
    "\n  mutation ConfirmVideoUpload($input: ConfirmVideoUploadInput!) {\n    confirmVideoUpload(input: $input) {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n": types.ConfirmVideoUploadDocument,
    "\n  mutation DeleteVideo {\n    deleteVideo\n  }\n": types.DeleteVideoDocument,
    "\n  fragment SpotifyTrackFields on SpotifyTrack {\n    id\n    title\n    artists\n    imageUrl\n    previewUrl\n    spotifyUrl\n  }\n": types.SpotifyTrackFieldsFragmentDoc,
    "\n  fragment MySpotifyFields on MySpotify {\n    displayName\n    connectedAt\n    topArtists {\n      id\n      name\n      imageUrl\n      spotifyUrl\n    }\n    anthem {\n      ...SpotifyTrackFields\n    }\n  }\n": types.MySpotifyFieldsFragmentDoc,
    "\n  query MyConnectedAccounts {\n    myConnectedAccounts {\n      spotify {\n        ...MySpotifyFields\n      }\n    }\n  }\n": types.MyConnectedAccountsDocument,
    "\n  mutation ConnectSpotify($input: ConnectSpotifyInput!) {\n    connectSpotify(input: $input) {\n      url\n    }\n  }\n": types.ConnectSpotifyDocument,
    "\n  mutation DisconnectSpotify {\n    disconnectSpotify\n  }\n": types.DisconnectSpotifyDocument,
    "\n  query SpotifyTopTracks {\n    spotifyTopTracks {\n      ...SpotifyTrackFields\n    }\n  }\n": types.SpotifyTopTracksDocument,
    "\n  query SearchSpotifyTracks($input: SearchSpotifyTracksInput!) {\n    searchSpotifyTracks(input: $input) {\n      ...SpotifyTrackFields\n    }\n  }\n": types.SearchSpotifyTracksDocument,
    "\n  mutation SetSpotifyAnthem($input: SetSpotifyAnthemInput!) {\n    setSpotifyAnthem(input: $input) {\n      ...MySpotifyFields\n    }\n  }\n": types.SetSpotifyAnthemDocument,
    "\n  fragment ProfileMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    gender\n    interestedIn\n  }\n": types.ProfileMeFieldsFragmentDoc,
    "\n  fragment MyProfileFields on MyProfile {\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    prompts {\n      key\n      answer\n    }\n    showGender\n    showRecentlyActive\n    hideAge\n    hideDistance\n    canHideAgeDistance\n    incognito\n    canGoIncognito\n    paused\n    pausedAt\n  }\n": types.MyProfileFieldsFragmentDoc,
    "\n  fragment DiscoverySettingsFields on DiscoverySettingsOutput {\n    maxDistanceKm\n    ageMin\n    ageMax\n    showGenders\n    widenWhenEmpty\n  }\n": types.DiscoverySettingsFieldsFragmentDoc,
    "\n  query MyProfile {\n    me {\n      ...ProfileMeFields\n    }\n    myProfile {\n      ...MyProfileFields\n    }\n  }\n": types.MyProfileDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...MyProfileFields\n    }\n  }\n": types.UpdateProfileDocument,
    "\n  mutation PauseProfile {\n    pauseProfile {\n      ...MyProfileFields\n    }\n  }\n": types.PauseProfileDocument,
    "\n  mutation ResumeProfile {\n    resumeProfile {\n      ...MyProfileFields\n    }\n  }\n": types.ResumeProfileDocument,
    "\n  query MyDiscoverySettings {\n    myDiscoverySettings {\n      ...DiscoverySettingsFields\n    }\n  }\n": types.MyDiscoverySettingsDocument,
    "\n  mutation UpdateDiscoverySettings($input: UpdateDiscoverySettingsInput!) {\n    updateDiscoverySettings(input: $input) {\n      ...DiscoverySettingsFields\n    }\n  }\n": types.UpdateDiscoverySettingsDocument,
    "\n  query MyCardPreview {\n    myCardPreview {\n      userId\n      firstName\n      age\n      distanceKm\n      passportPlace {\n        id\n        name\n        countryName\n      }\n      gender\n      photos {\n        id\n        url\n      }\n      bio\n      interests\n      jobTitle\n      company\n      school\n      heightCm\n      lookingFor\n      smoking\n      drinking\n      workout\n      pets\n      diet\n      zodiac\n      religion\n      recentlyActive\n      verified\n      prompts {\n        key\n        answer\n      }\n      video {\n        id\n        url\n        durationMs\n        width\n        height\n      }\n      spotify {\n        topArtists {\n          id\n          name\n          imageUrl\n          spotifyUrl\n        }\n        anthem {\n          id\n          title\n          artists\n          imageUrl\n          spotifyUrl\n        }\n      }\n    }\n  }\n": types.MyCardPreviewDocument,
    "\n  query ContactBlockConfig {\n    contactBlockConfig {\n      pepper\n      pepperVersion\n      maxHashes\n    }\n  }\n": types.ContactBlockConfigDocument,
    "\n  query ContactBlocks {\n    contactBlocks {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n": types.ContactBlocksDocument,
    "\n  mutation SyncContactBlocks($input: SyncContactBlocksInput!) {\n    syncContactBlocks(input: $input) {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n": types.SyncContactBlocksDocument,
    "\n  mutation RemoveAllContactBlocks {\n    removeAllContactBlocks\n  }\n": types.RemoveAllContactBlocksDocument,
    "\n  query MyModerationNotices {\n    myModerationNotices {\n      id\n      type\n      createdAt\n    }\n  }\n": types.MyModerationNoticesDocument,
    "\n  mutation AcknowledgeModerationNotice($id: ID!) {\n    acknowledgeModerationNotice(id: $id)\n  }\n": types.AcknowledgeModerationNoticeDocument,
    "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n": types.BlockUserDocument,
    "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input)\n  }\n": types.ReportUserDocument,
    "\n  query ReportableContacts {\n    reportableContacts {\n      userId\n      matchId\n      firstName\n      matchedAt\n      endedAt\n      photo {\n        id\n        url\n      }\n    }\n  }\n": types.ReportableContactsDocument,
    "\n  mutation SignOut {\n    signOut {\n      ok\n    }\n  }\n": types.SignOutDocument,
    "\n  mutation RefreshSession($input: RefreshSessionInput!) {\n    refreshSession(input: $input) {\n      session {\n        accessToken\n        refreshToken\n        needsConsent\n        user {\n          id\n          email\n          name\n          status\n        }\n      }\n    }\n  }\n": types.RefreshSessionDocument,
    "\n  query SettingsMe {\n    me {\n      id\n      email\n      locale\n    }\n    myIdentities {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": types.SettingsMeDocument,
    "\n  mutation UpdateLocale($input: UpdateLocaleInput!) {\n    updateLocale(input: $input) {\n      id\n      locale\n    }\n  }\n": types.UpdateLocaleDocument,
    "\n  mutation RequestEmailChange($input: RequestEmailChangeInput!) {\n    requestEmailChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n": types.RequestEmailChangeDocument,
    "\n  mutation RequestPhoneChange($input: RequestPhoneChangeInput!) {\n    requestPhoneChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n": types.RequestPhoneChangeDocument,
    "\n  mutation ConfirmPhoneChange($input: ConfirmPhoneChangeInput!) {\n    confirmPhoneChange(input: $input)\n  }\n": types.ConfirmPhoneChangeDocument,
    "\n  mutation ConfirmEmailChange($input: ConfirmEmailChangeInput!) {\n    confirmEmailChange(input: $input)\n  }\n": types.ConfirmEmailChangeDocument,
    "\n  mutation LinkGoogleIdentity($input: LinkGoogleIdentityInput!) {\n    linkGoogleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": types.LinkGoogleIdentityDocument,
    "\n  mutation LinkFacebookIdentity($input: LinkFacebookIdentityInput!) {\n    linkFacebookIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": types.LinkFacebookIdentityDocument,
    "\n  mutation LinkAppleIdentity($input: LinkAppleIdentityInput!) {\n    linkAppleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n": types.LinkAppleIdentityDocument,
    "\n  mutation UnlinkIdentity($input: IdentityIdInput!) {\n    unlinkIdentity(input: $input)\n  }\n": types.UnlinkIdentityDocument,
    "\n  mutation SignOutEverywhere {\n    signOutEverywhere {\n      ok\n    }\n  }\n": types.SignOutEverywhereDocument,
    "\n  mutation DeleteAccount($input: DeleteAccountInput) {\n    deleteAccount(input: $input) {\n      deletedAt\n      purgeAt\n    }\n  }\n": types.DeleteAccountDocument,
    "\n  query MyDataExport {\n    myDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n": types.MyDataExportDocument,
    "\n  mutation RequestDataExport {\n    requestDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n": types.RequestDataExportDocument,
    "\n  mutation DownloadDataExport($id: ID!) {\n    downloadDataExport(id: $id)\n  }\n": types.DownloadDataExportDocument,
    "\n  query SubscriptionProducts {\n    subscriptionProducts {\n      productId\n      plan\n      periodMonths\n    }\n  }\n": types.SubscriptionProductsDocument,
    "\n  query MySubscription {\n    mySubscription {\n      plan\n      status\n      store\n      expiresAt\n      willRenew\n      managementUrl\n      isTrial\n      source\n    }\n  }\n": types.MySubscriptionDocument,
    "\n  mutation VerifyAppStorePurchase($signedTransaction: String!) {\n    verifyAppStorePurchase(signedTransaction: $signedTransaction) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": types.VerifyAppStorePurchaseDocument,
    "\n  mutation VerifyPlayPurchase($productId: String!, $purchaseToken: String!) {\n    verifyPlayPurchase(productId: $productId, purchaseToken: $purchaseToken) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": types.VerifyPlayPurchaseDocument,
    "\n  mutation RestorePurchases($input: RestorePurchasesInput!) {\n    restorePurchases(input: $input) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": types.RestorePurchasesDocument,
    "\n  mutation RedeemPromoCode($code: String!) {\n    redeemPromoCode(code: $code) {\n      plan\n      status\n      expiresAt\n    }\n  }\n": types.RedeemPromoCodeDocument,
    "\n  query MyInvite {\n    myInvite {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n": types.MyInviteDocument,
    "\n  mutation ApplyInviteCode($code: String!) {\n    applyInviteCode(code: $code) {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n": types.ApplyInviteCodeDocument,
    "\n  query ConsumableProducts {\n    consumableProducts {\n      productId\n      kind\n      quantity\n    }\n  }\n": types.ConsumableProductsDocument,
    "\n  query MyBalances {\n    myBalances {\n      superLikes\n      boosts\n    }\n  }\n": types.MyBalancesDocument,
    "\n  mutation VerifyAppStoreConsumable($signedTransaction: String!) {\n    verifyAppStoreConsumable(signedTransaction: $signedTransaction) {\n      superLikes\n      boosts\n    }\n  }\n": types.VerifyAppStoreConsumableDocument,
    "\n  mutation VerifyPlayConsumable($productId: String!, $purchaseToken: String!) {\n    verifyPlayConsumable(productId: $productId, purchaseToken: $purchaseToken) {\n      superLikes\n      boosts\n    }\n  }\n": types.VerifyPlayConsumableDocument,
    "\n  mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n    submitSupportRequest(input: $input) {\n      id\n      category\n      createdAt\n    }\n  }\n": types.SubmitSupportRequestDocument,
    "\n  mutation CreateSupportScreenshotUpload($input: CreatePresignedUploadInput!) {\n    createSupportScreenshotUpload(input: $input) {\n      data {\n        uploadUrl\n        file {\n          id\n        }\n      }\n    }\n  }\n": types.CreateSupportScreenshotUploadDocument,
    "\n  mutation ConfirmSupportScreenshot($input: FileIdInput!) {\n    confirmSupportScreenshotUpload(input: $input) {\n      data {\n        id\n        status\n      }\n    }\n  }\n": types.ConfirmSupportScreenshotDocument,
    "\n  query MyVerification {\n    myVerification {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n": types.MyVerificationDocument,
    "\n  mutation StartVerification {\n    startVerification {\n      id\n      pose\n    }\n  }\n": types.StartVerificationDocument,
    "\n  mutation CreateVerificationUpload($input: CreateVerificationUploadInput!) {\n    createVerificationUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n": types.CreateVerificationUploadDocument,
    "\n  mutation SubmitVerification($requestId: ID!) {\n    submitVerification(requestId: $requestId) {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n": types.SubmitVerificationDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AppStatus($platform: DevicePlatform!, $version: String!) {\n    appStatus(platform: $platform, version: $version) {\n      forceUpdate\n      softUpdate\n      storeUrl\n      maintenance {\n        enabled\n        messageEn\n        messageVi\n        endsAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query AppStatus($platform: DevicePlatform!, $version: String!) {\n    appStatus(platform: $platform, version: $version) {\n      forceUpdate\n      softUpdate\n      storeUrl\n      maintenance {\n        enabled\n        messageEn\n        messageVi\n        endsAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n"): (typeof documents)["\n  fragment AuthPayloadFields on AuthPayload {\n    accessToken\n    refreshToken\n    isNewUser\n    needsConsent\n    user {\n      id\n      email\n      name\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RequestEmailOtp($input: RequestEmailOtpInput!) {\n    requestEmailOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyEmailOtp($input: VerifyEmailOtpInput!) {\n    verifyEmailOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPhoneOtp($input: RequestPhoneOtpInput!) {\n    requestPhoneOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RequestPhoneOtp($input: RequestPhoneOtpInput!) {\n    requestPhoneOtp(input: $input) {\n      challenge {\n        challengeId\n        resendAvailableAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyPhoneOtp($input: VerifyPhoneOtpInput!) {\n    verifyPhoneOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyPhoneOtp($input: VerifyPhoneOtpInput!) {\n    verifyPhoneOtp(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PhoneCountries {\n    phoneCountries {\n      countries {\n        code\n        dialCode\n      }\n    }\n  }\n"): (typeof documents)["\n  query PhoneCountries {\n    phoneCountries {\n      countries {\n        code\n        dialCode\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SignInWithGoogle($input: SignInWithGoogleInput!) {\n    signInWithGoogle(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignInWithFacebook($input: SignInWithFacebookInput!) {\n    signInWithFacebook(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SignInWithFacebook($input: SignInWithFacebookInput!) {\n    signInWithFacebook(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SignInWithApple($input: SignInWithAppleInput!) {\n    signInWithApple(input: $input) {\n      session {\n        ...AuthPayloadFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptConsent($input: AcceptConsentInput!) {\n    acceptConsent(input: $input) {\n      ok\n    }\n  }\n"): (typeof documents)["\n  mutation AcceptConsent($input: AcceptConsentInput!) {\n    acceptConsent(input: $input) {\n      ok\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n"): (typeof documents)["\n  query LegalDocumentVersions {\n    legalDocumentVersions {\n      type\n      version\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"): (typeof documents)["\n  mutation RestoreAccount($input: RestoreAccountInput!) {\n    restoreAccount(input: $input) {\n      ...AuthPayloadFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitBanAppeal($input: SubmitBanAppealInput!) {\n    submitBanAppeal(input: $input) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitBanAppeal($input: SubmitBanAppealInput!) {\n    submitBanAppeal(input: $input) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CallFields on Call {\n    id\n    conversationId\n    callerId\n    calleeId\n    status\n    endReason\n    outgoing\n    createdAt\n    answeredAt\n    endedAt\n    durationS\n    other {\n      userId\n      firstName\n      photos {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment CallFields on Call {\n    id\n    conversationId\n    callerId\n    calleeId\n    status\n    endReason\n    outgoing\n    createdAt\n    answeredAt\n    endedAt\n    durationS\n    other {\n      userId\n      firstName\n      photos {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CallJoinFields on CallJoin {\n    provider\n    url\n    token\n    room\n    expiresAt\n  }\n"): (typeof documents)["\n  fragment CallJoinFields on CallJoin {\n    provider\n    url\n    token\n    room\n    expiresAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetVideoCalls($conversationId: ID!, $enabled: Boolean!) {\n    setVideoCalls(conversationId: $conversationId, enabled: $enabled) {\n      ...VideoCallSettingsFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetVideoCalls($conversationId: ID!, $enabled: Boolean!) {\n    setVideoCalls(conversationId: $conversationId, enabled: $enabled) {\n      ...VideoCallSettingsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartCall($conversationId: ID!) {\n    startCall(conversationId: $conversationId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation StartCall($conversationId: ID!) {\n    startCall(conversationId: $conversationId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnswerCall($callId: ID!) {\n    answerCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AnswerCall($callId: ID!) {\n    answerCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeclineCall($callId: ID!) {\n    declineCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n"): (typeof documents)["\n  mutation DeclineCall($callId: ID!) {\n    declineCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EndCall($callId: ID!) {\n    endCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n"): (typeof documents)["\n  mutation EndCall($callId: ID!) {\n    endCall(callId: $callId) {\n      ...CallFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation JoinCall($callId: ID!) {\n    joinCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation JoinCall($callId: ID!) {\n    joinCall(callId: $callId) {\n      ...CallFields\n      join {\n        ...CallJoinFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation KeepCallAlive($callId: ID!) {\n    keepCallAlive(callId: $callId)\n  }\n"): (typeof documents)["\n  mutation KeepCallAlive($callId: ID!) {\n    keepCallAlive(callId: $callId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ActiveCall {\n    activeCall {\n      ...CallFields\n    }\n  }\n"): (typeof documents)["\n  query ActiveCall {\n    activeCall {\n      ...CallFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription CallEvents {\n    callEvents {\n      type\n      conversationId\n      call {\n        ...CallFields\n      }\n      videoCalls {\n        ...VideoCallSettingsFields\n      }\n    }\n  }\n"): (typeof documents)["\n  subscription CallEvents {\n    callEvents {\n      type\n      conversationId\n      call {\n        ...CallFields\n      }\n      videoCalls {\n        ...VideoCallSettingsFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment GifFields on Gif {\n    id\n    url\n    stillUrl\n    width\n    height\n    title\n  }\n"): (typeof documents)["\n  fragment GifFields on Gif {\n    id\n    url\n    stillUrl\n    width\n    height\n    title\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment VideoCallSettingsFields on VideoCallSettings {\n    mine\n    theirs\n    unlocked\n  }\n"): (typeof documents)["\n  fragment VideoCallSettingsFields on VideoCallSettings {\n    mine\n    theirs\n    unlocked\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ChatMessageFields on ChatMessage {\n    id\n    conversationId\n    clientMessageId\n    senderId\n    kind\n    text\n    photoUrl\n    gif {\n      ...GifFields\n    }\n    voiceUrl\n    voiceDurationMs\n    voiceWaveform\n    call {\n      id\n      status\n      durationS\n    }\n    unsentAt\n    unsendableUntil\n    mine\n    status\n    createdAt\n  }\n"): (typeof documents)["\n  fragment ChatMessageFields on ChatMessage {\n    id\n    conversationId\n    clientMessageId\n    senderId\n    kind\n    text\n    photoUrl\n    gif {\n      ...GifFields\n    }\n    voiceUrl\n    voiceDurationMs\n    voiceWaveform\n    call {\n      id\n      status\n      durationS\n    }\n    unsentAt\n    unsendableUntil\n    mine\n    status\n    createdAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ConversationFields on ChatConversation {\n    id\n    matchId\n    otherUserId\n    lastMessageAt\n    unreadCount\n    otherLastReadMessageId\n    videoCalls {\n      ...VideoCallSettingsFields\n    }\n    lastMessage {\n      ...ChatMessageFields\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n"): (typeof documents)["\n  fragment ConversationFields on ChatConversation {\n    id\n    matchId\n    otherUserId\n    lastMessageAt\n    unreadCount\n    otherLastReadMessageId\n    videoCalls {\n      ...VideoCallSettingsFields\n    }\n    lastMessage {\n      ...ChatMessageFields\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Conversations($first: Int, $after: String) {\n    conversations(first: $first, after: $after) {\n      data {\n        ...ConversationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Conversations($first: Int, $after: String) {\n    conversations(first: $first, after: $after) {\n      data {\n        ...ConversationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Conversation($conversationId: ID!) {\n    conversation(conversationId: $conversationId) {\n      ...ConversationFields\n    }\n  }\n"): (typeof documents)["\n  query Conversation($conversationId: ID!) {\n    conversation(conversationId: $conversationId) {\n      ...ConversationFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Messages($conversationId: ID!, $first: Int, $before: ID, $after: ID) {\n    messages(conversationId: $conversationId, first: $first, before: $before, after: $after) {\n      data {\n        ...ChatMessageFields\n      }\n      pageInfo {\n        hasNextPage\n        hasPreviousPage\n      }\n    }\n  }\n"): (typeof documents)["\n  query Messages($conversationId: ID!, $first: Int, $before: ID, $after: ID) {\n    messages(conversationId: $conversationId, first: $first, before: $before, after: $after) {\n      data {\n        ...ChatMessageFields\n      }\n      pageInfo {\n        hasNextPage\n        hasPreviousPage\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query UnreadSummary {\n    unreadSummary {\n      conversations\n      messages\n    }\n  }\n"): (typeof documents)["\n  query UnreadSummary {\n    unreadSummary {\n      conversations\n      messages\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...ChatMessageFields\n    }\n  }\n"): (typeof documents)["\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...ChatMessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Icebreakers($conversationId: ID!, $locale: String) {\n    icebreakers(conversationId: $conversationId, locale: $locale) {\n      key\n      text\n    }\n  }\n"): (typeof documents)["\n  query Icebreakers($conversationId: ID!, $locale: String) {\n    icebreakers(conversationId: $conversationId, locale: $locale) {\n      key\n      text\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateChatPhotoUpload($input: CreateChatPhotoUploadInput!) {\n    createChatPhotoUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"): (typeof documents)["\n  mutation CreateChatPhotoUpload($input: CreateChatPhotoUploadInput!) {\n    createChatPhotoUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateChatVoiceUpload($input: CreateChatVoiceUploadInput!) {\n    createChatVoiceUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"): (typeof documents)["\n  mutation CreateChatVoiceUpload($input: CreateChatVoiceUploadInput!) {\n    createChatVoiceUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnsendMessage($messageId: ID!) {\n    unsendMessage(messageId: $messageId) {\n      ...ChatMessageFields\n    }\n  }\n"): (typeof documents)["\n  mutation UnsendMessage($messageId: ID!) {\n    unsendMessage(messageId: $messageId) {\n      ...ChatMessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query TrendingGifs($first: Int, $offset: Int) {\n    trendingGifs(first: $first, offset: $offset) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n"): (typeof documents)["\n  query TrendingGifs($first: Int, $offset: Int) {\n    trendingGifs(first: $first, offset: $offset) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SearchGifs($query: String!, $first: Int, $offset: Int, $locale: String) {\n    searchGifs(query: $query, first: $first, offset: $offset, locale: $locale) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n"): (typeof documents)["\n  query SearchGifs($query: String!, $first: Int, $offset: Int, $locale: String) {\n    searchGifs(query: $query, first: $first, offset: $offset, locale: $locale) {\n      data {\n        ...GifFields\n      }\n      nextOffset\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkConversationRead($conversationId: ID!, $messageId: ID!) {\n    markConversationRead(conversationId: $conversationId, messageId: $messageId) {\n      conversationId\n      userId\n      lastReadMessageId\n    }\n  }\n"): (typeof documents)["\n  mutation MarkConversationRead($conversationId: ID!, $messageId: ID!) {\n    markConversationRead(conversationId: $conversationId, messageId: $messageId) {\n      conversationId\n      userId\n      lastReadMessageId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetTyping($conversationId: ID!, $isTyping: Boolean!) {\n    setTyping(conversationId: $conversationId, isTyping: $isTyping)\n  }\n"): (typeof documents)["\n  mutation SetTyping($conversationId: ID!, $isTyping: Boolean!) {\n    setTyping(conversationId: $conversationId, isTyping: $isTyping)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription MessageAdded {\n    messageAdded {\n      ...ChatMessageFields\n    }\n  }\n"): (typeof documents)["\n  subscription MessageAdded {\n    messageAdded {\n      ...ChatMessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription MessageUnsent {\n    messageUnsent {\n      ...ChatMessageFields\n    }\n  }\n"): (typeof documents)["\n  subscription MessageUnsent {\n    messageUnsent {\n      ...ChatMessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription TypingChanged($conversationId: ID!) {\n    typingChanged(conversationId: $conversationId) {\n      userId\n      isTyping\n    }\n  }\n"): (typeof documents)["\n  subscription TypingChanged($conversationId: ID!) {\n    typingChanged(conversationId: $conversationId) {\n      userId\n      isTyping\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription ConversationRead($conversationId: ID!) {\n    conversationRead(conversationId: $conversationId) {\n      userId\n      lastReadMessageId\n    }\n  }\n"): (typeof documents)["\n  subscription ConversationRead($conversationId: ID!) {\n    conversationRead(conversationId: $conversationId) {\n      userId\n      lastReadMessageId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment DeckCardFields on DeckCard {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    superLikedYou\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment DeckCardFields on DeckCard {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    superLikedYou\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SwipeLimitsFields on SwipeLimits {\n    likesRemaining\n    likesResetAt\n    superLikesRemaining\n    superLikesResetAt\n    superLikesBalance\n    canRewind\n  }\n"): (typeof documents)["\n  fragment SwipeLimitsFields on SwipeLimits {\n    likesRemaining\n    likesResetAt\n    superLikesRemaining\n    superLikesResetAt\n    superLikesBalance\n    canRewind\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DiscoveryDeck($first: Int!, $after: String) {\n    discoveryDeck(first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n"): (typeof documents)["\n  query DiscoveryDeck($first: Int!, $after: String) {\n    discoveryDeck(first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ExploreDeck($theme: String!, $first: Int!, $after: String) {\n    exploreDeck(theme: $theme, first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n"): (typeof documents)["\n  query ExploreDeck($theme: String!, $first: Int!, $after: String) {\n    exploreDeck(theme: $theme, first: $first, after: $after) {\n      cards {\n        ...DeckCardFields\n      }\n      nextCursor\n      exhausted\n      paused\n      widened {\n        distance\n        age\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query TopPicks {\n    topPicks {\n      cards {\n        ...DeckCardFields\n      }\n      locked {\n        imageUrl\n      }\n      total\n      unlocked\n      refreshesAt\n      paused\n    }\n  }\n"): (typeof documents)["\n  query TopPicks {\n    topPicks {\n      cards {\n        ...DeckCardFields\n      }\n      locked {\n        imageUrl\n      }\n      total\n      unlocked\n      refreshesAt\n      paused\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SwipeLimits {\n    swipeLimits {\n      ...SwipeLimitsFields\n    }\n  }\n"): (typeof documents)["\n  query SwipeLimits {\n    swipeLimits {\n      ...SwipeLimitsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Swipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n        targetId\n        action\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        other {\n          ...MatchProfileFields\n        }\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Swipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n        targetId\n        action\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        other {\n          ...MatchProfileFields\n        }\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Rewind {\n    rewind {\n      swipe {\n        id\n        targetId\n        action\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Rewind {\n    rewind {\n      swipe {\n        id\n        targetId\n        action\n      }\n      limits {\n        ...SwipeLimitsFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment BoostStatusFields on BoostStatus {\n    remaining\n    monthlyAllowance\n    balance\n    resetsAt\n    active {\n      id\n      startsAt\n      endsAt\n    }\n    summary {\n      id\n      views\n      likes\n    }\n  }\n"): (typeof documents)["\n  fragment BoostStatusFields on BoostStatus {\n    remaining\n    monthlyAllowance\n    balance\n    resetsAt\n    active {\n      id\n      startsAt\n      endsAt\n    }\n    summary {\n      id\n      views\n      likes\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyBoost {\n    myBoost {\n      ...BoostStatusFields\n    }\n  }\n"): (typeof documents)["\n  query MyBoost {\n    myBoost {\n      ...BoostStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ActivateBoost {\n    activateBoost {\n      ...BoostStatusFields\n    }\n  }\n"): (typeof documents)["\n  mutation ActivateBoost {\n    activateBoost {\n      ...BoostStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DismissBoostSummary($id: ID!) {\n    dismissBoostSummary(id: $id) {\n      ...BoostStatusFields\n    }\n  }\n"): (typeof documents)["\n  mutation DismissBoostSummary($id: ID!) {\n    dismissBoostSummary(id: $id) {\n      ...BoostStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PlaceFields on Place {\n    id\n    name\n    countryCode\n    countryName\n  }\n"): (typeof documents)["\n  fragment PlaceFields on Place {\n    id\n    name\n    countryCode\n    countryName\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PassportStatusFields on PassportStatus {\n    active {\n      ...PlaceFields\n    }\n    setAt\n    recent {\n      ...PlaceFields\n    }\n    canUsePassport\n  }\n"): (typeof documents)["\n  fragment PassportStatusFields on PassportStatus {\n    active {\n      ...PlaceFields\n    }\n    setAt\n    recent {\n      ...PlaceFields\n    }\n    canUsePassport\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyPassport {\n    myPassport {\n      ...PassportStatusFields\n    }\n  }\n"): (typeof documents)["\n  query MyPassport {\n    myPassport {\n      ...PassportStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SearchPlaces($query: String!, $first: Int!) {\n    searchPlaces(query: $query, first: $first) {\n      ...PlaceFields\n    }\n  }\n"): (typeof documents)["\n  query SearchPlaces($query: String!, $first: Int!) {\n    searchPlaces(query: $query, first: $first) {\n      ...PlaceFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetPassportLocation($input: SetPassportLocationInput!) {\n    setPassportLocation(input: $input) {\n      ...PassportStatusFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetPassportLocation($input: SetPassportLocationInput!) {\n    setPassportLocation(input: $input) {\n      ...PassportStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClearPassport {\n    clearPassport {\n      ...PassportStatusFields\n    }\n  }\n"): (typeof documents)["\n  mutation ClearPassport {\n    clearPassport {\n      ...PassportStatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n    legalDocument(type: $type, locale: $locale) {\n      id\n      type\n      locale\n      version\n      publishedAt\n      content\n    }\n  }\n"): (typeof documents)["\n  query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n    legalDocument(type: $type, locale: $locale) {\n      id\n      type\n      locale\n      version\n      publishedAt\n      content\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LegalVersions {\n    legalDocumentVersions {\n      type\n      version\n      publishedAt\n    }\n  }\n"): (typeof documents)["\n  query LegalVersions {\n    legalDocumentVersions {\n      type\n      version\n      publishedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MatchProfileFields on PublicProfile {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment MatchProfileFields on PublicProfile {\n    userId\n    firstName\n    age\n    distanceKm\n    passportPlace {\n      id\n      name\n      countryName\n    }\n    gender\n    photos {\n      id\n      url\n    }\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    recentlyActive\n    verified\n    prompts {\n      key\n      answer\n    }\n    video {\n      id\n      url\n      durationMs\n      width\n      height\n    }\n    spotify {\n      topArtists {\n        id\n        name\n        imageUrl\n        spotifyUrl\n      }\n      anthem {\n        id\n        title\n        artists\n        imageUrl\n        spotifyUrl\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MatchFields on Match {\n    id\n    createdAt\n    isSuperLike\n    isNew\n    expiresAt\n    canExtend\n    conversationId\n    unreadCount\n    lastMessage {\n      id\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n"): (typeof documents)["\n  fragment MatchFields on Match {\n    id\n    createdAt\n    isSuperLike\n    isNew\n    expiresAt\n    canExtend\n    conversationId\n    unreadCount\n    lastMessage {\n      id\n    }\n    other {\n      ...MatchProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query UnseenMatches {\n    unseenMatches {\n      ...MatchFields\n    }\n  }\n"): (typeof documents)["\n  query UnseenMatches {\n    unseenMatches {\n      ...MatchFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkMatchSeen($matchId: ID!) {\n    markMatchSeen(matchId: $matchId)\n  }\n"): (typeof documents)["\n  mutation MarkMatchSeen($matchId: ID!) {\n    markMatchSeen(matchId: $matchId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Matches($first: Int!, $after: String) {\n    matches(first: $first, after: $after) {\n      items {\n        ...MatchFields\n      }\n      nextCursor\n    }\n  }\n"): (typeof documents)["\n  query Matches($first: Int!, $after: String) {\n    matches(first: $first, after: $after) {\n      items {\n        ...MatchFields\n      }\n      nextCursor\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Match($id: ID!) {\n    match(id: $id) {\n      ...MatchFields\n    }\n  }\n"): (typeof documents)["\n  query Match($id: ID!) {\n    match(id: $id) {\n      ...MatchFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LikesYou($first: Int!, $after: String) {\n    likesYou(first: $first, after: $after) {\n      count\n      unlocked\n      nextCursor\n      previews {\n        imageUrl\n      }\n      profiles {\n        isSuperLike\n        likedAt\n        profile {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query LikesYou($first: Int!, $after: String) {\n    likesYou(first: $first, after: $after) {\n      count\n      unlocked\n      nextCursor\n      previews {\n        imageUrl\n      }\n      profiles {\n        isSuperLike\n        likedAt\n        profile {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LikesYouSwipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        conversationId\n        other {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation LikesYouSwipe($targetId: ID!, $action: SwipeAction!) {\n    swipe(targetId: $targetId, action: $action) {\n      swipe {\n        id\n      }\n      match {\n        id\n        createdAt\n        isSuperLike\n        # MAT-66: the ring shows at once, before the list refetches.\n        expiresAt\n        canExtend\n        conversationId\n        other {\n          ...MatchProfileFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ExtendMatch($matchId: ID!) {\n    extendMatch(matchId: $matchId) {\n      id\n      expiresAt\n      canExtend\n    }\n  }\n"): (typeof documents)["\n  mutation ExtendMatch($matchId: ID!) {\n    extendMatch(matchId: $matchId) {\n      id\n      expiresAt\n      canExtend\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Unmatch($matchId: ID!) {\n    unmatch(matchId: $matchId)\n  }\n"): (typeof documents)["\n  mutation Unmatch($matchId: ID!) {\n    unmatch(matchId: $matchId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyMainPhoto {\n    myPhotos {\n      data {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyMainPhoto {\n    myPhotos {\n      data {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription MatchCreated {\n    matchCreated {\n      ...MatchFields\n    }\n  }\n"): (typeof documents)["\n  subscription MatchCreated {\n    matchCreated {\n      ...MatchFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription MatchRemoved {\n    matchRemoved {\n      matchId\n    }\n  }\n"): (typeof documents)["\n  subscription MatchRemoved {\n    matchRemoved {\n      matchId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RegisterPushToken($token: String!, $deviceId: String!, $platform: DevicePlatform!) {\n    registerPushToken(token: $token, deviceId: $deviceId, platform: $platform)\n  }\n"): (typeof documents)["\n  mutation RegisterPushToken($token: String!, $deviceId: String!, $platform: DevicePlatform!) {\n    registerPushToken(token: $token, deviceId: $deviceId, platform: $platform)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n"): (typeof documents)["\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query NotificationPreferences {\n    notificationPreferences {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n"): (typeof documents)["\n  query NotificationPreferences {\n    notificationPreferences {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateNotificationPreferences($input: UpdateNotificationPreferencesInput!) {\n    updateNotificationPreferences(input: $input) {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateNotificationPreferences($input: UpdateNotificationPreferencesInput!) {\n    updateNotificationPreferences(input: $input) {\n      newMatch\n      newMessage\n      superLike\n      accountUpdates\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MarketingEmailConsent {\n    marketingEmailConsent {\n      optIn\n      changedAt\n    }\n  }\n"): (typeof documents)["\n  query MarketingEmailConsent {\n    marketingEmailConsent {\n      optIn\n      changedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetMarketingEmailOptIn($optIn: Boolean!, $source: MemberConsentSource!) {\n    setMarketingEmailOptIn(optIn: $optIn, source: $source) {\n      optIn\n      changedAt\n    }\n  }\n"): (typeof documents)["\n  mutation SetMarketingEmailOptIn($optIn: Boolean!, $source: MemberConsentSource!) {\n    setMarketingEmailOptIn(optIn: $optIn, source: $source) {\n      optIn\n      changedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n"): (typeof documents)["\n  fragment OnboardingMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    birthdayConfirmedAt\n    gender\n    interestedIn\n    onboarding {\n      completed\n      nextStep\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  query OnboardingMe {\n    me {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateOnboarding($input: UpdateOnboardingInput!) {\n    updateOnboarding(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmBirthday($input: ConfirmBirthdayInput!) {\n    confirmBirthday(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateLocation($input: UpdateLocationInput!) {\n    updateLocation(input: $input) {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteOnboarding {\n    completeOnboarding {\n      ...OnboardingMeFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PhotoFields on Photo {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n"): (typeof documents)["\n  fragment PhotoFields on Photo {\n    id\n    url\n    position\n    width\n    height\n    moderationStatus\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyPhotos {\n    myPhotos {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreatePhotoUpload($input: CreatePhotoUploadInput!) {\n    createPhotoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmPhotoUpload($input: ConfirmPhotoUploadInput!) {\n    confirmPhotoUpload(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n"): (typeof documents)["\n  mutation DeletePhoto($input: PhotoIdInput!) {\n    deletePhoto(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReorderPhotos($input: ReorderPhotosInput!) {\n    reorderPhotos(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ReorderPhotos($input: ReorderPhotosInput!) {\n    reorderPhotos(input: $input) {\n      data {\n        ...PhotoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MyVideoFields on ProfileVideo {\n    id\n    url\n    durationMs\n    width\n    height\n    contentType\n    sizeBytes\n    moderationStatus\n    rejectionReason\n    createdAt\n  }\n"): (typeof documents)["\n  fragment MyVideoFields on ProfileVideo {\n    id\n    url\n    durationMs\n    width\n    height\n    contentType\n    sizeBytes\n    moderationStatus\n    rejectionReason\n    createdAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyVideo {\n    myVideo {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyVideo {\n    myVideo {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateVideoUpload($input: CreateVideoUploadInput!) {\n    createVideoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n        expiresAt\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateVideoUpload($input: CreateVideoUploadInput!) {\n    createVideoUpload(input: $input) {\n      data {\n        uploadId\n        uploadUrl\n        expiresAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmVideoUpload($input: ConfirmVideoUploadInput!) {\n    confirmVideoUpload(input: $input) {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmVideoUpload($input: ConfirmVideoUploadInput!) {\n    confirmVideoUpload(input: $input) {\n      data {\n        ...MyVideoFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteVideo {\n    deleteVideo\n  }\n"): (typeof documents)["\n  mutation DeleteVideo {\n    deleteVideo\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SpotifyTrackFields on SpotifyTrack {\n    id\n    title\n    artists\n    imageUrl\n    previewUrl\n    spotifyUrl\n  }\n"): (typeof documents)["\n  fragment SpotifyTrackFields on SpotifyTrack {\n    id\n    title\n    artists\n    imageUrl\n    previewUrl\n    spotifyUrl\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MySpotifyFields on MySpotify {\n    displayName\n    connectedAt\n    topArtists {\n      id\n      name\n      imageUrl\n      spotifyUrl\n    }\n    anthem {\n      ...SpotifyTrackFields\n    }\n  }\n"): (typeof documents)["\n  fragment MySpotifyFields on MySpotify {\n    displayName\n    connectedAt\n    topArtists {\n      id\n      name\n      imageUrl\n      spotifyUrl\n    }\n    anthem {\n      ...SpotifyTrackFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyConnectedAccounts {\n    myConnectedAccounts {\n      spotify {\n        ...MySpotifyFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyConnectedAccounts {\n    myConnectedAccounts {\n      spotify {\n        ...MySpotifyFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConnectSpotify($input: ConnectSpotifyInput!) {\n    connectSpotify(input: $input) {\n      url\n    }\n  }\n"): (typeof documents)["\n  mutation ConnectSpotify($input: ConnectSpotifyInput!) {\n    connectSpotify(input: $input) {\n      url\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DisconnectSpotify {\n    disconnectSpotify\n  }\n"): (typeof documents)["\n  mutation DisconnectSpotify {\n    disconnectSpotify\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SpotifyTopTracks {\n    spotifyTopTracks {\n      ...SpotifyTrackFields\n    }\n  }\n"): (typeof documents)["\n  query SpotifyTopTracks {\n    spotifyTopTracks {\n      ...SpotifyTrackFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SearchSpotifyTracks($input: SearchSpotifyTracksInput!) {\n    searchSpotifyTracks(input: $input) {\n      ...SpotifyTrackFields\n    }\n  }\n"): (typeof documents)["\n  query SearchSpotifyTracks($input: SearchSpotifyTracksInput!) {\n    searchSpotifyTracks(input: $input) {\n      ...SpotifyTrackFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetSpotifyAnthem($input: SetSpotifyAnthemInput!) {\n    setSpotifyAnthem(input: $input) {\n      ...MySpotifyFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetSpotifyAnthem($input: SetSpotifyAnthemInput!) {\n    setSpotifyAnthem(input: $input) {\n      ...MySpotifyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProfileMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    gender\n    interestedIn\n  }\n"): (typeof documents)["\n  fragment ProfileMeFields on Me {\n    id\n    status\n    firstName\n    birthday\n    gender\n    interestedIn\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MyProfileFields on MyProfile {\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    prompts {\n      key\n      answer\n    }\n    showGender\n    showRecentlyActive\n    hideAge\n    hideDistance\n    canHideAgeDistance\n    incognito\n    canGoIncognito\n    paused\n    pausedAt\n  }\n"): (typeof documents)["\n  fragment MyProfileFields on MyProfile {\n    bio\n    interests\n    jobTitle\n    company\n    school\n    heightCm\n    lookingFor\n    smoking\n    drinking\n    workout\n    pets\n    diet\n    zodiac\n    religion\n    prompts {\n      key\n      answer\n    }\n    showGender\n    showRecentlyActive\n    hideAge\n    hideDistance\n    canHideAgeDistance\n    incognito\n    canGoIncognito\n    paused\n    pausedAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment DiscoverySettingsFields on DiscoverySettingsOutput {\n    maxDistanceKm\n    ageMin\n    ageMax\n    showGenders\n    widenWhenEmpty\n  }\n"): (typeof documents)["\n  fragment DiscoverySettingsFields on DiscoverySettingsOutput {\n    maxDistanceKm\n    ageMin\n    ageMax\n    showGenders\n    widenWhenEmpty\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyProfile {\n    me {\n      ...ProfileMeFields\n    }\n    myProfile {\n      ...MyProfileFields\n    }\n  }\n"): (typeof documents)["\n  query MyProfile {\n    me {\n      ...ProfileMeFields\n    }\n    myProfile {\n      ...MyProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...MyProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...MyProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation PauseProfile {\n    pauseProfile {\n      ...MyProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation PauseProfile {\n    pauseProfile {\n      ...MyProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ResumeProfile {\n    resumeProfile {\n      ...MyProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation ResumeProfile {\n    resumeProfile {\n      ...MyProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyDiscoverySettings {\n    myDiscoverySettings {\n      ...DiscoverySettingsFields\n    }\n  }\n"): (typeof documents)["\n  query MyDiscoverySettings {\n    myDiscoverySettings {\n      ...DiscoverySettingsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateDiscoverySettings($input: UpdateDiscoverySettingsInput!) {\n    updateDiscoverySettings(input: $input) {\n      ...DiscoverySettingsFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateDiscoverySettings($input: UpdateDiscoverySettingsInput!) {\n    updateDiscoverySettings(input: $input) {\n      ...DiscoverySettingsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyCardPreview {\n    myCardPreview {\n      userId\n      firstName\n      age\n      distanceKm\n      passportPlace {\n        id\n        name\n        countryName\n      }\n      gender\n      photos {\n        id\n        url\n      }\n      bio\n      interests\n      jobTitle\n      company\n      school\n      heightCm\n      lookingFor\n      smoking\n      drinking\n      workout\n      pets\n      diet\n      zodiac\n      religion\n      recentlyActive\n      verified\n      prompts {\n        key\n        answer\n      }\n      video {\n        id\n        url\n        durationMs\n        width\n        height\n      }\n      spotify {\n        topArtists {\n          id\n          name\n          imageUrl\n          spotifyUrl\n        }\n        anthem {\n          id\n          title\n          artists\n          imageUrl\n          spotifyUrl\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyCardPreview {\n    myCardPreview {\n      userId\n      firstName\n      age\n      distanceKm\n      passportPlace {\n        id\n        name\n        countryName\n      }\n      gender\n      photos {\n        id\n        url\n      }\n      bio\n      interests\n      jobTitle\n      company\n      school\n      heightCm\n      lookingFor\n      smoking\n      drinking\n      workout\n      pets\n      diet\n      zodiac\n      religion\n      recentlyActive\n      verified\n      prompts {\n        key\n        answer\n      }\n      video {\n        id\n        url\n        durationMs\n        width\n        height\n      }\n      spotify {\n        topArtists {\n          id\n          name\n          imageUrl\n          spotifyUrl\n        }\n        anthem {\n          id\n          title\n          artists\n          imageUrl\n          spotifyUrl\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ContactBlockConfig {\n    contactBlockConfig {\n      pepper\n      pepperVersion\n      maxHashes\n    }\n  }\n"): (typeof documents)["\n  query ContactBlockConfig {\n    contactBlockConfig {\n      pepper\n      pepperVersion\n      maxHashes\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ContactBlocks {\n    contactBlocks {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n"): (typeof documents)["\n  query ContactBlocks {\n    contactBlocks {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SyncContactBlocks($input: SyncContactBlocksInput!) {\n    syncContactBlocks(input: $input) {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n"): (typeof documents)["\n  mutation SyncContactBlocks($input: SyncContactBlocksInput!) {\n    syncContactBlocks(input: $input) {\n      count\n      syncedAt\n      pepperVersion\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveAllContactBlocks {\n    removeAllContactBlocks\n  }\n"): (typeof documents)["\n  mutation RemoveAllContactBlocks {\n    removeAllContactBlocks\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyModerationNotices {\n    myModerationNotices {\n      id\n      type\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query MyModerationNotices {\n    myModerationNotices {\n      id\n      type\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcknowledgeModerationNotice($id: ID!) {\n    acknowledgeModerationNotice(id: $id)\n  }\n"): (typeof documents)["\n  mutation AcknowledgeModerationNotice($id: ID!) {\n    acknowledgeModerationNotice(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n"): (typeof documents)["\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input)\n  }\n"): (typeof documents)["\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ReportableContacts {\n    reportableContacts {\n      userId\n      matchId\n      firstName\n      matchedAt\n      endedAt\n      photo {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  query ReportableContacts {\n    reportableContacts {\n      userId\n      matchId\n      firstName\n      matchedAt\n      endedAt\n      photo {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignOut {\n    signOut {\n      ok\n    }\n  }\n"): (typeof documents)["\n  mutation SignOut {\n    signOut {\n      ok\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RefreshSession($input: RefreshSessionInput!) {\n    refreshSession(input: $input) {\n      session {\n        accessToken\n        refreshToken\n        needsConsent\n        user {\n          id\n          email\n          name\n          status\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RefreshSession($input: RefreshSessionInput!) {\n    refreshSession(input: $input) {\n      session {\n        accessToken\n        refreshToken\n        needsConsent\n        user {\n          id\n          email\n          name\n          status\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SettingsMe {\n    me {\n      id\n      email\n      locale\n    }\n    myIdentities {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query SettingsMe {\n    me {\n      id\n      email\n      locale\n    }\n    myIdentities {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateLocale($input: UpdateLocaleInput!) {\n    updateLocale(input: $input) {\n      id\n      locale\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateLocale($input: UpdateLocaleInput!) {\n    updateLocale(input: $input) {\n      id\n      locale\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestEmailChange($input: RequestEmailChangeInput!) {\n    requestEmailChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n"): (typeof documents)["\n  mutation RequestEmailChange($input: RequestEmailChangeInput!) {\n    requestEmailChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPhoneChange($input: RequestPhoneChangeInput!) {\n    requestPhoneChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n"): (typeof documents)["\n  mutation RequestPhoneChange($input: RequestPhoneChangeInput!) {\n    requestPhoneChange(input: $input) {\n      expiresAt\n      resendAvailableAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmPhoneChange($input: ConfirmPhoneChangeInput!) {\n    confirmPhoneChange(input: $input)\n  }\n"): (typeof documents)["\n  mutation ConfirmPhoneChange($input: ConfirmPhoneChangeInput!) {\n    confirmPhoneChange(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmEmailChange($input: ConfirmEmailChangeInput!) {\n    confirmEmailChange(input: $input)\n  }\n"): (typeof documents)["\n  mutation ConfirmEmailChange($input: ConfirmEmailChangeInput!) {\n    confirmEmailChange(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LinkGoogleIdentity($input: LinkGoogleIdentityInput!) {\n    linkGoogleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  mutation LinkGoogleIdentity($input: LinkGoogleIdentityInput!) {\n    linkGoogleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LinkFacebookIdentity($input: LinkFacebookIdentityInput!) {\n    linkFacebookIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  mutation LinkFacebookIdentity($input: LinkFacebookIdentityInput!) {\n    linkFacebookIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LinkAppleIdentity($input: LinkAppleIdentityInput!) {\n    linkAppleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  mutation LinkAppleIdentity($input: LinkAppleIdentityInput!) {\n    linkAppleIdentity(input: $input) {\n      id\n      provider\n      email\n      phone\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnlinkIdentity($input: IdentityIdInput!) {\n    unlinkIdentity(input: $input)\n  }\n"): (typeof documents)["\n  mutation UnlinkIdentity($input: IdentityIdInput!) {\n    unlinkIdentity(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignOutEverywhere {\n    signOutEverywhere {\n      ok\n    }\n  }\n"): (typeof documents)["\n  mutation SignOutEverywhere {\n    signOutEverywhere {\n      ok\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteAccount($input: DeleteAccountInput) {\n    deleteAccount(input: $input) {\n      deletedAt\n      purgeAt\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteAccount($input: DeleteAccountInput) {\n    deleteAccount(input: $input) {\n      deletedAt\n      purgeAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyDataExport {\n    myDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  query MyDataExport {\n    myDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestDataExport {\n    requestDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  mutation RequestDataExport {\n    requestDataExport {\n      id\n      status\n      requestedAt\n      readyAt\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DownloadDataExport($id: ID!) {\n    downloadDataExport(id: $id)\n  }\n"): (typeof documents)["\n  mutation DownloadDataExport($id: ID!) {\n    downloadDataExport(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SubscriptionProducts {\n    subscriptionProducts {\n      productId\n      plan\n      periodMonths\n    }\n  }\n"): (typeof documents)["\n  query SubscriptionProducts {\n    subscriptionProducts {\n      productId\n      plan\n      periodMonths\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MySubscription {\n    mySubscription {\n      plan\n      status\n      store\n      expiresAt\n      willRenew\n      managementUrl\n      isTrial\n      source\n    }\n  }\n"): (typeof documents)["\n  query MySubscription {\n    mySubscription {\n      plan\n      status\n      store\n      expiresAt\n      willRenew\n      managementUrl\n      isTrial\n      source\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyAppStorePurchase($signedTransaction: String!) {\n    verifyAppStorePurchase(signedTransaction: $signedTransaction) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyAppStorePurchase($signedTransaction: String!) {\n    verifyAppStorePurchase(signedTransaction: $signedTransaction) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyPlayPurchase($productId: String!, $purchaseToken: String!) {\n    verifyPlayPurchase(productId: $productId, purchaseToken: $purchaseToken) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyPlayPurchase($productId: String!, $purchaseToken: String!) {\n    verifyPlayPurchase(productId: $productId, purchaseToken: $purchaseToken) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestorePurchases($input: RestorePurchasesInput!) {\n    restorePurchases(input: $input) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  mutation RestorePurchases($input: RestorePurchasesInput!) {\n    restorePurchases(input: $input) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RedeemPromoCode($code: String!) {\n    redeemPromoCode(code: $code) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  mutation RedeemPromoCode($code: String!) {\n    redeemPromoCode(code: $code) {\n      plan\n      status\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyInvite {\n    myInvite {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n"): (typeof documents)["\n  query MyInvite {\n    myInvite {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ApplyInviteCode($code: String!) {\n    applyInviteCode(code: $code) {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n"): (typeof documents)["\n  mutation ApplyInviteCode($code: String!) {\n    applyInviteCode(code: $code) {\n      code\n      link\n      rewardDays\n      maxRewards\n      rewardedCount\n      pendingCount\n      canApplyCode\n      invited\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ConsumableProducts {\n    consumableProducts {\n      productId\n      kind\n      quantity\n    }\n  }\n"): (typeof documents)["\n  query ConsumableProducts {\n    consumableProducts {\n      productId\n      kind\n      quantity\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyBalances {\n    myBalances {\n      superLikes\n      boosts\n    }\n  }\n"): (typeof documents)["\n  query MyBalances {\n    myBalances {\n      superLikes\n      boosts\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyAppStoreConsumable($signedTransaction: String!) {\n    verifyAppStoreConsumable(signedTransaction: $signedTransaction) {\n      superLikes\n      boosts\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyAppStoreConsumable($signedTransaction: String!) {\n    verifyAppStoreConsumable(signedTransaction: $signedTransaction) {\n      superLikes\n      boosts\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyPlayConsumable($productId: String!, $purchaseToken: String!) {\n    verifyPlayConsumable(productId: $productId, purchaseToken: $purchaseToken) {\n      superLikes\n      boosts\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyPlayConsumable($productId: String!, $purchaseToken: String!) {\n    verifyPlayConsumable(productId: $productId, purchaseToken: $purchaseToken) {\n      superLikes\n      boosts\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n    submitSupportRequest(input: $input) {\n      id\n      category\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n    submitSupportRequest(input: $input) {\n      id\n      category\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateSupportScreenshotUpload($input: CreatePresignedUploadInput!) {\n    createSupportScreenshotUpload(input: $input) {\n      data {\n        uploadUrl\n        file {\n          id\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateSupportScreenshotUpload($input: CreatePresignedUploadInput!) {\n    createSupportScreenshotUpload(input: $input) {\n      data {\n        uploadUrl\n        file {\n          id\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmSupportScreenshot($input: FileIdInput!) {\n    confirmSupportScreenshotUpload(input: $input) {\n      data {\n        id\n        status\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmSupportScreenshot($input: FileIdInput!) {\n    confirmSupportScreenshotUpload(input: $input) {\n      data {\n        id\n        status\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyVerification {\n    myVerification {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n"): (typeof documents)["\n  query MyVerification {\n    myVerification {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartVerification {\n    startVerification {\n      id\n      pose\n    }\n  }\n"): (typeof documents)["\n  mutation StartVerification {\n    startVerification {\n      id\n      pose\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateVerificationUpload($input: CreateVerificationUploadInput!) {\n    createVerificationUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"): (typeof documents)["\n  mutation CreateVerificationUpload($input: CreateVerificationUploadInput!) {\n    createVerificationUpload(input: $input) {\n      uploadId\n      uploadUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitVerification($requestId: ID!) {\n    submitVerification(requestId: $requestId) {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitVerification($requestId: ID!) {\n    submitVerification(requestId: $requestId) {\n      status\n      badge\n      verifiedAt\n      reason\n      attemptsLeft\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;