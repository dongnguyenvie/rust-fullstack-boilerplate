import { Injectable } from '@nestjs/common';
import { PhotoScreeningProviderName } from '../moderation.constants';
import type { PhotoScreeningProvider, ScreeningInput, ScreeningResult } from './photo-screening.provider';

/**
 * Development screening (MOD-29): approves everything, except a key containing
 * `nsfw` (rejected) or `review` (sent to the photo queue), for manual testing.
 */
@Injectable()
export class StubProvider implements PhotoScreeningProvider {
  readonly name = PhotoScreeningProviderName.STUB;

  async screen({ storageKey }: ScreeningInput): Promise<ScreeningResult> {
    const key = storageKey.toLowerCase();
    if (key.includes('nsfw')) {
      return { provider: this.name, labels: [{ name: 'Explicit Nudity', parent: '', confidence: 99 }] };
    }
    if (key.includes('review')) {
      return { provider: this.name, labels: [{ name: 'Suggestive', parent: '', confidence: 70 }] };
    }
    return { provider: this.name, labels: [] };
  }
}
