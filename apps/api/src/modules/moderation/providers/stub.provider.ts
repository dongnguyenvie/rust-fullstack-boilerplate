import { Injectable } from '@nestjs/common';
import { ScreeningProviderName } from '../moderation.constants';
import type { PhotoScreeningProvider, ScreeningInput, ScreeningResult } from './photo-screening.provider';

/**
 * Development screening (MOD-29): approves everything, except a key containing
 * `nsfw` (rejected) or `review` (sent to the photo queue), for manual testing.
 * Every photo has one face unless its key contains `noface` (MOD-5).
 */
@Injectable()
export class StubProvider implements PhotoScreeningProvider {
  readonly name = ScreeningProviderName.STUB;

  async screen({ storageKey, detectFaces }: ScreeningInput): Promise<ScreeningResult> {
    const key = storageKey.toLowerCase();
    const faces = detectFaces ? (key.includes('noface') ? 0 : 1) : null;
    if (key.includes('nsfw')) {
      return {
        provider: this.name,
        labels: [{ name: 'Explicit Nudity', parent: '', confidence: 99 }],
        faces,
      };
    }
    if (key.includes('review')) {
      return { provider: this.name, labels: [{ name: 'Suggestive', parent: '', confidence: 70 }], faces };
    }
    return { provider: this.name, labels: [], faces };
  }
}
