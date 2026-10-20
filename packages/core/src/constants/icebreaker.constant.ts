import type { Locale } from '../enums/member.enum';
import type { Interest } from './profile.constant';

/**
 * Icebreaker catalog (chat.md CHA-50..55). The API picks and fills the
 * templates; placeholders are `{name}`, `{interest}`, `{jobTitle}`, `{school}`.
 */

export type IcebreakerLocale = `${Locale}`;

export type IcebreakerText = Record<IcebreakerLocale, string>;

/** CHA-52: put before an interest question when both members have that interest. */
export const ICEBREAKER_SHARED_PREFIX: IcebreakerText = {
  en: 'We both like {interest}!',
  vi: 'Hai mình đều thích {interest}!',
};

/** CHA-52: per-interest opener; `label` fills `{interest}` mid-sentence (lower case). */
export const ICEBREAKER_INTERESTS: Record<Interest, { label: IcebreakerText; question: IcebreakerText }> = {
  travel: {
    label: { en: 'travel', vi: 'du lịch' },
    question: {
      en: "What's the best trip you've ever taken?",
      vi: 'Chuyến đi đáng nhớ nhất của bạn là ở đâu?',
    },
  },
  hiking: {
    label: { en: 'hiking', vi: 'leo núi' },
    question: { en: 'Which trail should be on my list?', vi: 'Cung đường leo núi nào mình nên thử?' },
  },
  camping: {
    label: { en: 'camping', vi: 'cắm trại' },
    question: { en: 'Tent under the stars or glamping?', vi: 'Cắm lều ngắm sao hay glamping tiện nghi?' },
  },
  beach: {
    label: { en: 'the beach', vi: 'biển' },
    question: { en: "What's your favourite beach so far?", vi: 'Bãi biển yêu thích nhất của bạn là ở đâu?' },
  },
  gym: {
    label: { en: 'the gym', vi: 'tập gym' },
    question: { en: 'Leg day: love it or skip it?', vi: 'Ngày tập chân: thích hay né?' },
  },
  running: {
    label: { en: 'running', vi: 'chạy bộ' },
    question: { en: 'Morning runs or evening runs?', vi: 'Bạn chạy bộ buổi sáng hay buổi tối?' },
  },
  yoga: {
    label: { en: 'yoga', vi: 'yoga' },
    question: { en: "Which pose do you still can't do?", vi: 'Tư thế yoga nào bạn vẫn chưa làm được?' },
  },
  football: {
    label: { en: 'football', vi: 'bóng đá' },
    question: { en: 'Which team do you support?', vi: 'Bạn là fan đội bóng nào?' },
  },
  badminton: {
    label: { en: 'badminton', vi: 'cầu lông' },
    question: { en: 'Up for a match sometime?', vi: 'Hôm nào làm một trận cầu lông không?' },
  },
  swimming: {
    label: { en: 'swimming', vi: 'bơi lội' },
    question: { en: 'Pool or open water?', vi: 'Bạn thích bơi hồ hay bơi biển?' },
  },
  cycling: {
    label: { en: 'cycling', vi: 'đạp xe' },
    question: { en: "What's the longest ride you've done?", vi: 'Chuyến đạp xe dài nhất của bạn là bao xa?' },
  },
  cooking: {
    label: { en: 'cooking', vi: 'nấu ăn' },
    question: { en: "What's your signature dish?", vi: 'Món tủ của bạn là món gì?' },
  },
  coffee: {
    label: { en: 'coffee', vi: 'cà phê' },
    question: { en: "What's your go-to coffee order?", vi: 'Bạn hay gọi món cà phê nào nhất?' },
  },
  food: {
    label: { en: 'good food', vi: 'ăn uống' },
    question: { en: "What's one place I have to eat at?", vi: 'Quán nào mình nhất định phải thử?' },
  },
  wine: {
    label: { en: 'wine', vi: 'rượu vang' },
    question: { en: 'Red, white or rosé?', vi: 'Vang đỏ, vang trắng hay rosé?' },
  },
  music: {
    label: { en: 'music', vi: 'âm nhạc' },
    question: {
      en: 'What song is stuck in your head right now?',
      vi: 'Bài hát nào đang lởn vởn trong đầu bạn lúc này?',
    },
  },
  concerts: {
    label: { en: 'concerts', vi: 'đi concert' },
    question: { en: "What's the best show you've been to?", vi: 'Concert đáng nhớ nhất bạn từng đi là gì?' },
  },
  karaoke: {
    label: { en: 'karaoke', vi: 'karaoke' },
    question: { en: "What's your karaoke song?", vi: 'Bài karaoke tủ của bạn là bài gì?' },
  },
  movies: {
    label: { en: 'movies', vi: 'xem phim' },
    question: {
      en: 'What movie could you watch again and again?',
      vi: 'Bộ phim nào bạn xem bao nhiêu lần cũng không chán?',
    },
  },
  anime: {
    label: { en: 'anime', vi: 'anime' },
    question: { en: 'Which anime should I start with?', vi: 'Mình nên bắt đầu xem anime nào?' },
  },
  reading: {
    label: { en: 'reading', vi: 'đọc sách' },
    question: {
      en: "What's the last book you couldn't put down?",
      vi: 'Cuốn sách gần nhất khiến bạn đọc không rời tay là gì?',
    },
  },
  writing: {
    label: { en: 'writing', vi: 'viết lách' },
    question: { en: 'What do you like to write about?', vi: 'Bạn thích viết về điều gì?' },
  },
  photography: {
    label: { en: 'photography', vi: 'chụp ảnh' },
    question: { en: "What's your favourite thing to photograph?", vi: 'Bạn thích chụp gì nhất?' },
  },
  art: {
    label: { en: 'art', vi: 'nghệ thuật' },
    question: { en: 'Which artist do you keep coming back to?', vi: 'Nghệ sĩ nào bạn mê nhất?' },
  },
  fashion: {
    label: { en: 'fashion', vi: 'thời trang' },
    question: { en: 'How would you describe your style?', vi: 'Phong cách ăn mặc của bạn thế nào?' },
  },
  gaming: {
    label: { en: 'gaming', vi: 'chơi game' },
    question: { en: 'What are you playing at the moment?', vi: 'Dạo này bạn đang chơi game gì?' },
  },
  tech: {
    label: { en: 'tech', vi: 'công nghệ' },
    question: { en: "What's the coolest gadget you own?", vi: 'Món đồ công nghệ xịn nhất bạn có là gì?' },
  },
  pets: {
    label: { en: 'pets', vi: 'thú cưng' },
    question: { en: 'Dog person or cat person?', vi: 'Bạn mê chó hay mê mèo?' },
  },
  volunteering: {
    label: { en: 'volunteering', vi: 'tình nguyện' },
    question: { en: 'What cause is close to your heart?', vi: 'Hoạt động tình nguyện nào bạn tâm đắc nhất?' },
  },
  startups: {
    label: { en: 'startups', vi: 'khởi nghiệp' },
    question: { en: "What's an idea you'd love to build?", vi: 'Bạn ấp ủ ý tưởng khởi nghiệp nào?' },
  },
};

/** CHA-51 (2): openers about the other member's profile details. */
export const ICEBREAKER_DETAILS: { key: string; field: 'jobTitle' | 'school'; text: IcebreakerText }[] = [
  {
    key: 'detail.job',
    field: 'jobTitle',
    text: {
      en: 'What do you enjoy most about being a {jobTitle}?',
      vi: 'Bạn thích điều gì nhất khi làm {jobTitle}?',
    },
  },
  {
    key: 'detail.school',
    field: 'school',
    text: {
      en: 'What was the best part of {school}?',
      vi: 'Hồi ở {school} bạn nhớ nhất điều gì?',
    },
  },
];

/** CHA-51 (4): openers that need nothing but a first name. */
export const ICEBREAKER_GENERIC: { key: string; text: IcebreakerText }[] = [
  {
    key: 'generic.week',
    text: {
      en: "Hi {name}! What's the best thing that happened to you this week?",
      vi: 'Chào {name}! Tuần này có chuyện gì vui nhất với bạn?',
    },
  },
  {
    key: 'generic.weekend',
    text: {
      en: 'Hey {name}, what does your perfect weekend look like?',
      vi: 'Hi {name}, cuối tuần lý tưởng của bạn trông như thế nào?',
    },
  },
  {
    key: 'generic.twoTruths',
    text: {
      en: 'Two truths and a lie, {name}: you go first!',
      vi: 'Chơi "hai thật một xạo" nhé {name}, bạn bắt đầu trước!',
    },
  },
  {
    key: 'generic.food',
    text: {
      en: 'Hi {name}! Street food or fancy dinner?',
      vi: 'Chào {name}! Bạn thích ăn vỉa hè hay nhà hàng sang chảnh?',
    },
  },
  {
    key: 'generic.trip',
    text: {
      en: 'If you could fly anywhere tomorrow, {name}, where would you go?',
      vi: 'Nếu mai được bay đi bất cứ đâu, {name} sẽ đi đâu?',
    },
  },
  {
    key: 'generic.emoji',
    text: {
      en: 'Hey {name}! Describe yourself in three emojis.',
      vi: 'Hi {name}! Tả bản thân bằng ba emoji đi.',
    },
  },
];

/** Fills `{placeholder}`s; null when one of them has no value (CHA-52). */
export function fillIcebreaker(
  template: string,
  values: Record<string, string | null | undefined>,
): string | null {
  let missing = false;
  const text = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = values[key]?.trim();
    if (!value) missing = true;
    return value ?? '';
  });
  return missing ? null : text;
}
