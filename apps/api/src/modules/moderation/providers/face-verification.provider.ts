/** DI token for the face-comparison backend, chosen by `FACE_VERIFICATION_PROVIDER` (MOD-68). */
export const FACE_VERIFICATION_PROVIDER = 'FACE_VERIFICATION_PROVIDER';

export interface StoredImage {
  storageKey: string;
  bucket: string;
}

export interface FaceVerificationInput {
  selfie: StoredImage;
  /** The member's approved photos the selfie is compared with (MOD-69). */
  references: StoredImage[];
}

export interface FaceVerificationResult {
  provider: string;
  /** Faces in the selfie at confidence ≥ 90. */
  faces: number;
  /** Best 0–100 similarity against any reference; 0 when nothing compared. */
  similarity: number;
}

/** Compares a posed selfie with profile photos; throws on a provider failure (the request then stays for a moderator, MOD-68). */
export interface FaceVerificationProvider {
  readonly name: string;
  verify(input: FaceVerificationInput): Promise<FaceVerificationResult>;
}
