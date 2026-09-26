/**
 * CHA-62 word and phrase lists. Matched as whole words after normalization
 * (lower case, leetspeak undone, repeated letters collapsed), so list each term
 * once in its plain spelling. Vietnamese terms keep their diacritics; common
 * unaccented abbreviations are listed on their own.
 */

export const OFFENSIVE_WORDS_EN = [
  // Insults and abuse aimed at the reader.
  'fuck you',
  'fuck off',
  'fucking',
  'motherfucker',
  'bitch',
  'son of a bitch',
  'slut',
  'whore',
  'cunt',
  'dickhead',
  'asshole',
  'bastard',
  'piece of shit',
  'retard',
  'retarded',
  'loser',
  'ugly bitch',
  'fat cow',
  'shut up bitch',
  // Slurs.
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'tranny',
  'chink',
  'spic',
  // Sexual harassment.
  'suck my dick',
  'send nudes',
  'show me your tits',
  'sit on my face',
  // Threats and self-harm baiting.
  'kill yourself',
  'kys',
  'go die',
  'i will kill you',
  'i will rape you',
];

export const OFFENSIVE_WORDS_VI = [
  // Chửi thề, xúc phạm.
  'địt',
  'đụ',
  'đụ má',
  'địt mẹ',
  'đéo',
  'đĩ',
  'con đĩ',
  'điếm',
  'đồ điếm',
  'lồn',
  'cặc',
  'buồi',
  'óc chó',
  'đồ chó',
  'con chó',
  'mặt lồn',
  'ngu như chó',
  'thằng ngu',
  'con ngu',
  'đồ ngu',
  'khốn nạn',
  'mất dạy',
  'đồ rác rưởi',
  'cút đi',
  // Đe doạ.
  'đi chết đi',
  'tao giết mày',
  'chết mẹ mày',
  // Viết tắt không dấu phổ biến.
  'dcm',
  'đm',
  'đcm',
  'vcl',
  'vkl',
  'clm',
  'djt',
  'dit me',
  'du ma',
  'oc cho',
];
