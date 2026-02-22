import { Character } from './character.js'
import { Message, MessageRole, createMessage, generateMessageId } from './message.js'

/**
 * Chat creation options
 */
export interface ChatCreateOptions {
  includeFirstMessage?: boolean
  id?: string
  name?: string
}

/**
 * Add message options
 */
export interface AddMessageOptions {
  tokens?: number
  metadata?: Record<string, any>
}

/**
 * Context retrieval options
 */
export interface ContextOptions {
  maxTokens?: number
}

/**
 * Chat state for serialization
 */
export interface ChatState {
  id: string
  characterName: string
  name: string
  messages: Message[]
  createdAt: number
  lastActivityAt: number
  tokenCount: number
}

/**
 * Generate a unique chat ID
 */
function generateChatId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

/**
 * Chat represents a conversation with a character
 */
export class Chat {
  id: string
  character: Character
  name: string
  messages: Message[]
  createdAt: number
  lastActivityAt: number
  tokenCount: number

  constructor(
    character: Character,
    options: {
      id?: string
      name?: string
      messages?: Message[]
      createdAt?: number
      lastActivityAt?: number
      tokenCount?: number
    } = {}
  ) {
    this.id = options.id ?? generateChatId()
    this.character = character
    this.name = options.name ?? ''
    this.messages = options.messages ?? []
    this.createdAt = options.createdAt ?? Date.now()
    this.lastActivityAt = options.lastActivityAt ?? Date.now()
    this.tokenCount = options.tokenCount ?? 0
  }

  /**
   * Create a new chat with a character
   */
  static create(character: Character, options: ChatCreateOptions = {}): Chat {
    const chat = new Chat(character, {
      id: options.id,
      name: options.name,
    })

    // Add character's first message if provided
    if (options.includeFirstMessage !== false && character.firstMessage) {
      chat.addCharacterMessage(character.firstMessage)
    }

    return chat
  }

  /**
   * Restore a chat from JSON state
   */
  static fromJSON(json: ChatState, character: Character): Chat {
    return new Chat(character, {
      id: json.id,
      name: json.name,
      messages: json.messages,
      createdAt: json.createdAt,
      lastActivityAt: json.lastActivityAt,
      tokenCount: json.tokenCount,
    })
  }

  /**
   * Add a user message to the chat
   */
  addUserMessage(content: string, options: AddMessageOptions = {}): void {
    const message = createMessage('user', content, options)
    this.messages.push(message)
    this.tokenCount += options.tokens ?? 0
    this.lastActivityAt = Date.now()
  }

  /**
   * Add a character response to the chat
   */
  addCharacterMessage(content: string, options: AddMessageOptions = {}): void {
    const message = createMessage('character', content, options)
    this.messages.push(message)
    this.tokenCount += options.tokens ?? 0
    this.lastActivityAt = Date.now()
  }

  /**
   * Add a system message (rarely used, for meta-instructions)
   */
  addSystemMessage(content: string, options: AddMessageOptions = {}): void {
    const message = createMessage('system', content, options)
    this.messages.push(message)
    this.tokenCount += options.tokens ?? 0
    this.lastActivityAt = Date.now()
  }

  /**
   * Get conversation context formatted for LLM
   * Returns messages in the format expected by the LLM API
   */
  getConversationContext(options: ContextOptions = {}): Array<{ role: 'user' | 'assistant' | 'system'; content: string }> {
    let messages = this.messages

    // Prune if maxTokens is set
    if (options.maxTokens && this.tokenCount > options.maxTokens) {
      messages = this._pruneMessages(options.maxTokens)
    }

    // Convert to LLM format
    return messages.map(msg => ({
      role: msg.role === 'character' ? 'assistant' as const : msg.role as 'user' | 'system',
      content: msg.content,
    }))
  }

  /**
   * Prune older messages to fit within token limit
   * Preserves recent messages
   */
  private _pruneMessages(maxTokens: number): Message[] {
    const result: Message[] = []
    let currentTokens = 0

    // Work backwards from most recent messages
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const msg = this.messages[i]
      const msgTokens = msg.tokens ?? 0

      if (currentTokens + msgTokens <= maxTokens) {
        result.unshift(msg)
        currentTokens += msgTokens
      } else {
        break
      }
    }

    return result
  }

  /**
   * Serialize chat to JSON for persistence
   */
  toJSON(): ChatState {
    return {
      id: this.id,
      characterName: this.character.name,
      name: this.name,
      messages: this.messages,
      createdAt: this.createdAt,
      lastActivityAt: this.lastActivityAt,
      tokenCount: this.tokenCount,
    }
  }
}