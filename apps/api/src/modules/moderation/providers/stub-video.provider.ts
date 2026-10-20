import { Injectable } from '@nestjs/common';
import { ScreeningProviderName } from '../moderation.constants';
import type { ScreeningResult } from './photo-screening.provider';
import type { VideoScreeningInput, VideoScreeningProvider } from './video-screening.provider';

/** Development video screening (MOD-72): same key rules as the photo stub (`nsfw` rejects, `review` queues). */
@Injectable()
export class StubVideoProvider implements VideoScreeningProvider {
  readonly name = ScreeningProviderName.STUB;

  async screen({ storageKey }: VideoScreeningInput): Promise<ScreeningResult> {
    const key = storageKey.toLowerCase();
    if (key.includes('nsfw')) {
      return {
        provider: this.name,
        labels: [{ name: 'Explicit Nudity', parent: '', confidence: 99 }],
        faces: null,
      };
    }
    if (key.includes('review')) {
      return {
        provider: this.name,
        labels: [{ name: 'Suggestive', parent: '', confidence: 70 }],
        faces: null,
      };
    }
    return { provider: this.name, labels: [], faces: null };
  }
}
