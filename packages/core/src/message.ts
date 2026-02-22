/**
 * Message role type
 */
export type MessageRole = 'user' | 'character' | 'system'

/**
 * Message in a chat conversation
 */
export interface Message {
  id: string
  role: MessageRole
  content: string
  timestamp: number
  tokens?: number
  metadata?: Record<string, any>
}

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

/**
 * Create a new message
 */
export function createMessage(
  role: MessageRole,
  content: string,
  options: { tokens?: number; metadata?: Record<string, any> } = {}
): Message {
  return {
    id: generateMessageId(),
    role,
    content,
    timestamp: Date.now(),
    tokens: options.tokens,
    metadata: options.metadata,
  }
}