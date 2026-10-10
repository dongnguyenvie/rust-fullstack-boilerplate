import { createCursorOutput } from '@modules/@shared/dtos/cursor-output.factory';
import { Gif } from './chat.dto';

export const TrendingGifsOutput = createCursorOutput(Gif, 'TrendingGifsOutput');
export type TrendingGifsOutput = InstanceType<typeof TrendingGifsOutput>;
