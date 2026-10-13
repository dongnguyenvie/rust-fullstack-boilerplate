import { createCursorOutput } from '@shared/dtos/cursor-output.factory';
import { ChatConversation } from './chat.dto';

export const ConversationsOutput = createCursorOutput(ChatConversation, 'ConversationsOutput');
export type ConversationsOutput = InstanceType<typeof ConversationsOutput>;
