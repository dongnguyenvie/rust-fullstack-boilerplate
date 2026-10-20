import { createConfigFake } from '@test/index';
import {
  HttpOffensiveTextClassifier,
  normalizeForClassifier,
  WordListClassifier,
} from './offensive-text.classifier';

describe('offensive text classifiers (CHA-60..63)', () => {
  const words = new WordListClassifier();

  afterEach(() => jest.restoreAllMocks());

  it('CHA-62: normalizes case, leetspeak and repeated letters', () => {
    expect(normalizeForClassifier('B1TCH!!')).toBe('bitch');
    expect(normalizeForClassifier('fuuuuck   y0u')).toBe('fuck you');
    expect(normalizeForClassifier('$h@me')).toBe('shame');
  });

  it.each(['you are a bitch', 'b1tch', 'FUUUCK YOU', 'just kill yourself', 'đồ lồn', 'dcm'])(
    'CHA-62: %j is risky',
    (text) => {
      expect(words.isRiskySync(text)).toBe(true);
    },
  );

  it.each(['hello there', 'so bitchy', 'trời lớn quá', 'class assignment', 'dm me'])(
    'CHA-62: %j is not',
    (text) => {
      expect(words.isRiskySync(text)).toBe(false);
    },
  );

  it('isRisky resolves the word-list verdict', async () => {
    await expect(words.isRisky('bitch')).resolves.toBe(true);
  });

  describe('HTTP provider (CHA-63)', () => {
    const config = createConfigFake({
      'chats.offensiveText.url': 'https://score.test',
      'chats.offensiveText.threshold': 0.8,
    });
    const http = new HttpOffensiveTextClassifier(words, config);
    const answer = (body: unknown, status = 200) =>
      jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

    it('a word-list hit is risky without calling the service', async () => {
      const fetch = answer({ score: 0 });
      await expect(http.isRisky('bitch')).resolves.toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('a score at or above the threshold is risky', async () => {
      const fetch = answer({ score: 0.8 });
      await expect(http.isRisky('nice weather')).resolves.toBe(true);
      expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)).toEqual({ text: 'nice weather' });
      answer({ score: 0.79 });
      await expect(http.isRisky('nice weather')).resolves.toBe(false);
    });

    it('a failed call falls back to the word list alone', async () => {
      answer({}, 500);
      await expect(http.isRisky('nice weather')).resolves.toBe(false);
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('timeout'));
      await expect(http.isRisky('nice weather')).resolves.toBe(false);
    });

    it('without a URL only the word list runs', async () => {
      const fetch = answer({ score: 1 });
      const bare = new HttpOffensiveTextClassifier(words, createConfigFake());
      await expect(bare.isRisky('nice weather')).resolves.toBe(false);
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
