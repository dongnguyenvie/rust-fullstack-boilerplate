/** Profile fields, prompts and limits shared by api, web and mobile (profile.md). */
import { Diet, Drinking, LookingFor, Pets, Religion, Smoking, Workout, Zodiac } from '../enums/profile.enum';
import { Locale } from '../enums/member.enum';

/**
 * PRO-37: the fixed interest catalog. Keys are stored as-is; labels live in each
 * app's EN / VI locale files under `interests.<key>`.
 */
export const INTERESTS = [
  'travel',
  'hiking',
  'camping',
  'beach',
  'gym',
  'running',
  'yoga',
  'football',
  'badminton',
  'swimming',
  'cycling',
  'cooking',
  'coffee',
  'food',
  'wine',
  'music',
  'concerts',
  'karaoke',
  'movies',
  'anime',
  'reading',
  'writing',
  'photography',
  'art',
  'fashion',
  'gaming',
  'tech',
  'pets',
  'volunteering',
  'startups',
] as const;

export type Interest = (typeof INTERESTS)[number];

export function isInterest(key: string): key is Interest {
  return (INTERESTS as readonly string[]).includes(key);
}

/** PRO-30..35: profile field limits (characters, cm). */
export const PROFILE_LIMITS = {
  bioMax: 500,
  jobTitleMax: 50,
  companyMax: 50,
  schoolMax: 80,
  interestsMax: 5,
  heightMinCm: 120,
  heightMaxCm: 220,
} as const;

/** PRO-3: first name length after trimming, and the characters it may contain. */
export const FIRST_NAME_MAX = 30;
/** Unicode letters (Vietnamese diacritics included), combining marks, spaces, `-` and `'`. */
export const FIRST_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '-]*$/u;

/** PRO-20: a profile holds 2–9 photos. PRO-21: accepted upload types, size and smallest side. */
export const PHOTO_LIMITS = {
  min: 2,
  max: 9,
  contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  maxBytes: 10 * 1024 * 1024,
  minSidePx: 320,
} as const;

/**
 * PRO-81: lifestyle fields in display order with their options. Clients render the
 * pickers and chips from this; labels live under `lifestyle.<field>.title` and
 * `lifestyle.<field>.options.<KEY>` in each app's locale files.
 */
export const LIFESTYLE_FIELDS = [
  { key: 'smoking', options: Object.values(Smoking) },
  { key: 'drinking', options: Object.values(Drinking) },
  { key: 'workout', options: Object.values(Workout) },
  { key: 'pets', options: Object.values(Pets) },
  { key: 'diet', options: Object.values(Diet) },
  { key: 'zodiac', options: Object.values(Zodiac) },
  { key: 'religion', options: Object.values(Religion) },
] as const;

export type LifestyleField = (typeof LIFESTYLE_FIELDS)[number]['key'];

export const LIFESTYLE_FIELD_KEYS = LIFESTYLE_FIELDS.map((f) => f.key) as LifestyleField[];

/**
 * The value of each lifestyle field; `null` when the member prefers not to say.
 * Values are the enum keys as string literals, so both the core enums and
 * the string unions of the generated API models fit.
 */
export type Lifestyle = {
  smoking: `${Smoking}` | null;
  drinking: `${Drinking}` | null;
  workout: `${Workout}` | null;
  pets: `${Pets}` | null;
  diet: `${Diet}` | null;
  zodiac: `${Zodiac}` | null;
  religion: `${Religion}` | null;
};

/**
 * Profile prompt catalog (profile.md PRO-140..145). The API stores only the key;
 * clients show the question in the member's locale. A key is never removed while
 * answers may use it: set `retired` instead (kept for display, hidden from the picker).
 */

export type PromptLocale = `${Locale}`;

export interface ProfilePromptDef {
  key: string;
  text: Record<PromptLocale, string>;
  retired?: boolean;
}

export const PROFILE_PROMPTS: readonly ProfilePromptDef[] = [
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
  {
    key: 'weirdly_attracted',
    text: { en: "I'm weirdly attracted to", vi: 'Tôi bị thu hút một cách lạ lùng bởi' },
  },
  {
    key: 'recent_discovery',
    text: { en: 'Something I recently discovered', vi: 'Điều tôi mới khám phá gần đây' },
  },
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
