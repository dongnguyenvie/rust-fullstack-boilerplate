import { Injectable } from '@nestjs/common';
import { FaceVerificationProviderName } from '../verification.constants';
import type { FaceVerificationInput, FaceVerificationProvider, FaceVerificationResult } from './face-verification.provider';

/**
 * Development face check (MOD-69): one face, similarity 99; a selfie key
 * containing `noface` has no face, one containing `lowmatch` scores 50.
 */
@Injectable()
export class StubFaceVerificationProvider implements FaceVerificationProvider {
  readonly name = FaceVerificationProviderName.STUB;

  async verify({ selfie }: FaceVerificationInput): Promise<FaceVerificationResult> {
    const key = selfie.storageKey.toLowerCase();
    if (key.includes('noface')) return { provider: this.name, faces: 0, similarity: 0 };
    return { provider: this.name, faces: 1, similarity: key.includes('lowmatch') ? 50 : 99 };
  }
}
