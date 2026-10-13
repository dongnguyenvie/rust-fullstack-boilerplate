import { createCursorOutput } from '@shared/dtos/cursor-output.factory';
import { ChatMessage } from './chat.dto';

export const MessagesOutput = createCursorOutput(ChatMessage, 'MessagesOutput');
export type MessagesOutput = InstanceType<typeof MessagesOutput>;
