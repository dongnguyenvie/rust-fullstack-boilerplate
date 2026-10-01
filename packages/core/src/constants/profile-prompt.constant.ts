/**
 * Profile prompt catalog (profile.md PRO-140..145). The API stores only the key;
 * clients show the question in the member's locale. A key is never removed while
 * answers may use it: set `retired` instead (kept for display, hidden from the picker).
 */

export type PromptLocale = 'en' | 'vi';

export interface ProfilePrompt {
  key: string;
  text: Record<PromptLocale, string>;
  retired?: boolean;
}

export const PROFILE_PROMPTS: readonly ProfilePrompt[] = [
  { key: 'perfect_sunday', text: { en: 'My perfect Sunday', vi: 'Chủ nhật hoàn hảo của tôi' } },
  { key: 'simple_pleasures', text: { en: 'My simple pleasures', vi: 'Niềm vui giản dị của tôi' } },
  { key: 'green_flag', text: { en: 'A green flag I look for', vi: 'Dấu hiệu tích cực tôi tìm kiếm' } },
  { key: 'dealbreaker', text: { en: 'My dealbreaker', vi: 'Điều tôi không thể chấp nhận' } },
  { key: 'first_date', text: { en: 'My ideal first date', vi: 'Buổi hẹn đầu lý tưởng của tôi' } },
  { key: 'two_truths', text: { en: 'Two truths and a lie', vi: 'Hai sự thật và một lời nói dối' } },
  { key: 'unpopular_opinion', text: { en: 'My unpopular opinion', vi: 'Quan điểm "ngược dòng" của tôi' } },
  { key: 'geek_out', text: { en: 'I geek out on', vi: 'Tôi mê mẩn' } },
  { key: 'best_travel', text: { en: 'The best trip I ever took', vi: 'Chuyến đi tuyệt nhất của tôi' } },
  { key: 'go_to_karaoke', text: { en: 'My go-to karaoke song', vi: 'Bài karaoke "ruột" của tôi' } },
  { key: 'comfort_food', text: { en: 'My comfort food', vi: 'Món ăn "chữa lành" của tôi' } },
  { key: 'life_goal', text: { en: 'A life goal of mine', vi: 'Một mục tiêu sống của tôi' } },
  { key: 'never_shut_up', text: { en: "I won't shut up about", vi: 'Tôi có thể nói mãi về' } },
  { key: 'together_we', text: { en: 'Together, we could', vi: 'Cùng nhau, chúng ta có thể' } },
  { key: 'love_language', text: { en: 'My love language is', vi: 'Ngôn ngữ tình yêu của tôi là' } },
  { key: 'weirdly_attracted', text: { en: "I'm weirdly attracted to", vi: 'Tôi bị thu hút một cách lạ lùng bởi' } },
  { key: 'recent_discovery', text: { en: 'Something I recently discovered', vi: 'Điều tôi mới khám phá gần đây' } },
  { key: 'friends_say', text: { en: 'My friends describe me as', vi: 'Bạn bè tả tôi là' } },
  { key: 'secret_talent', text: { en: 'My secret talent', vi: 'Tài lẻ bí mật của tôi' } },
  { key: 'looking_for_someone', text: { en: "I'm looking for someone who", vi: 'Tôi tìm một người' } },
];

/** PRO-141: answers per profile and characters per answer. */
export const PROMPT_LIMITS = { answersMax: 3, answerMax: 150 } as const;

/** A key the picker offers (known and not retired). */
export function isActivePrompt(key: string): boolean {
  return PROFILE_PROMPTS.some((p) => p.key === key && !p.retired);
}

/** The question in `locale`, falling back to EN; the key itself when unknown. */
export function promptText(key: string, locale: string): string {
  const prompt = PROFILE_PROMPTS.find((p) => p.key === key);
  if (!prompt) return key;
  return prompt.text[(locale === 'vi' ? 'vi' : 'en') as PromptLocale];
}

/** PRO-150: profile video limits. */
export const PROFILE_VIDEO_LIMITS = {
  maxBytes: 30 * 1024 * 1024,
  maxDurationMs: 15_000,
  contentTypes: ['video/mp4', 'video/quicktime', 'video/webm'],
} as const;
