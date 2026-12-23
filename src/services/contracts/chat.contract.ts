import type { ActiveMode } from "@/shared/navigation/types";
import type { ServiceResponse, EntityId, PaginatedResult, PaginationParams } from "@/types/common";
import type {
  Conversation, ChatTarget, ChatResolution,
  ConversationListParams,
  MarkConversationReadInput,
  Message,
  SendMessageInput,
} from "@/types/domain";

export interface ChatService {
  resolve(target: ChatTarget): ServiceResponse<ChatResolution>;
  listSaved(params: ConversationListParams): ServiceResponse<PaginatedResult<Conversation> & { totalUnread: number }>;
  getConversation(conversationId: EntityId, mode: ActiveMode): ServiceResponse<Conversation>;
  listMessages(conversationId: EntityId, params?: PaginationParams & { newestFirst?: boolean }): ServiceResponse<PaginatedResult<Message>>;
  sendText(input: SendMessageInput): ServiceResponse<Message>;
  markRead(input: MarkConversationReadInput): ServiceResponse<Conversation>;
}
