/** Toast for a failed send, unsend or recording; NOT_FOUND never gets here (the screen just leaves, CHA-29). */
export function chatErrorKey(code: string): string {
  switch (code) {
    case 'RATE_LIMITED':
      return 'chat.errors.rateLimited';
    case 'MESSAGE_TOO_LONG':
      return 'chat.errors.tooLong';
    case 'MESSAGE_EMPTY':
      return 'chat.errors.empty';
    case 'PHOTO_UNSUPPORTED':
      return 'chat.errors.photoUnsupported';
    case 'PHOTO_REJECTED':
      return 'chat.errors.photoRejected';
    case 'GIF_UNAVAILABLE':
      return 'chat.errors.gifUnavailable';
    case 'VOICE_INVALID':
      return 'chat.errors.voiceInvalid';
    case 'UNSEND_EXPIRED':
      return 'chat.errors.unsendExpired';
    case 'UNSEND_FAILED':
      return 'chat.errors.unsendFailed';
    case 'MIC_DENIED':
      return 'chat.errors.micDenied';
    case 'RECORD_FAILED':
      return 'chat.errors.recordFailed';
    case 'NETWORK':
      return 'chat.errors.network';
    default:
      return 'chat.errors.generic';
  }
}
