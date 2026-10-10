import { createCursorOutput } from '@modules/@shared/dtos/cursor-output.factory';
import { Gif } from './chat.dto';

export const SearchGifsOutput = createCursorOutput(Gif, 'SearchGifsOutput');
export type SearchGifsOutput = InstanceType<typeof SearchGifsOutput>;
