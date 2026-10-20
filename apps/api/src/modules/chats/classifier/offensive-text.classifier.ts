import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OFFENSIVE_WORDS_EN, OFFENSIVE_WORDS_VI } from './offensive-words';

/** DI token for the CHA-60 classifier, chosen by `OFFENSIVE_TEXT_PROVIDER` (CHA-63). */
export const OFFENSIVE_TEXT_CLASSIFIER = 'OFFENSIVE_TEXT_CLASSIFIER';

export interface OffensiveTextClassifier {
  /** True when the text should get the "Are you sure?" prompt. Never throws. */
  isRisky(text: string): Promise<boolean>;
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '@': 'a', $: 's' };

/** CHA-62: lower case (NFC), leetspeak undone, runs of one letter collapsed to one, other symbols to spaces. */
export function normalizeForClassifier(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[0134@$]/g, (c) => LEET[c] ?? c)
    .replace(/(\p{L})\1+/gu, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** CHA-62: EN / VI list, whole words only. */
@Injectable()
export class WordListClassifier implements OffensiveTextClassifier {
  private readonly pattern: RegExp;

  constructor() {
    const terms = [
      ...new Set([...OFFENSIVE_WORDS_EN, ...OFFENSIVE_WORDS_VI].map(normalizeForClassifier).filter(Boolean)),
    ];
    // Longest first so a phrase wins over a word inside it; escaping is moot after normalization.
    terms.sort((a, b) => b.length - a.length);
    this.pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.join('|')})(?![\\p{L}\\p{N}])`, 'u');
  }

  isRiskySync(text: string): boolean {
    return this.pattern.test(normalizeForClassifier(text));
  }

  async isRisky(text: string): Promise<boolean> {
    return this.isRiskySync(text);
  }
}

/**
 * CHA-63: word list plus an HTTP scoring service (`{ text }` → `{ score }`).
 * A failed or slow call leaves the word-list verdict alone.
 */
@Injectable()
export class HttpOffensiveTextClassifier implements OffensiveTextClassifier {
  private readonly logger = new Logger(HttpOffensiveTextClassifier.name);
  private readonly timeoutMs = 800;

  constructor(
    private readonly words: WordListClassifier,
    private readonly config: ConfigService,
  ) {}

  async isRisky(text: string): Promise<boolean> {
    if (this.words.isRiskySync(text)) return true;
    const url = this.config.get<string>('chats.offensiveText.url');
    if (!url) return false;
    const threshold = this.config.getOrThrow<number>('chats.offensiveText.threshold');
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { score } = (await response.json()) as { score?: number };
      return typeof score === 'number' && score >= threshold;
    } catch (error) {
      this.logger.warn(`Offensive text provider failed, word list only: ${(error as Error).message}`);
      return false;
    }
  }
}
