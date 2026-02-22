import { describe, it, expect, beforeEach } from 'vitest'
import { Chat, ChatState } from '../src/chat.js'
import { Message, MessageRole } from '../src/message.js'
import { Character } from '../src/character.js'

describe('Chat', () => {
  let testCharacter: Character

  beforeEach(() => {
    testCharacter = new Character({
      name: 'TestBot',
      description: 'A test character',
      personality: 'Friendly',
      scenario: 'Testing environment',
      firstMessage: 'Hello, I am TestBot!',
      exampleDialogues: [],
      systemPrompt: '',
      tags: [],
      creator: 'Rivbot',
      characterVersion: '1.0',
    })
  })

  describe('create', () => {
    it('should create new chat with character', () => {
      const chat = Chat.create(testCharacter)

      expect(chat.character.name).toBe('TestBot')
      expect(chat.messages).toHaveLength(1) // First message from character
      expect(chat.messages[0].role).toBe('character')
      expect(chat.messages[0].content).toBe('Hello, I am TestBot!')
    })

    it('should create empty chat without first message', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })

      expect(chat.messages).toHaveLength(0)
    })

    it('should generate unique chat ID', () => {
      const chat1 = Chat.create(testCharacter)
      const chat2 = Chat.create(testCharacter)

      expect(chat1.id).not.toBe(chat2.id)
    })
  })

  describe('addMessage', () => {
    it('should add user message to chat', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      chat.addUserMessage('Hello TestBot!')

      expect(chat.messages).toHaveLength(1)
      expect(chat.messages[0].role).toBe('user')
      expect(chat.messages[0].content).toBe('Hello TestBot!')
    })

    it('should add character response to chat', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      chat.addCharacterMessage('Hello user!')

      expect(chat.messages).toHaveLength(1)
      expect(chat.messages[0].role).toBe('character')
    })

    it('should include timestamp on messages', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      const before = Date.now()
      chat.addUserMessage('Test')
      const after = Date.now()

      expect(chat.messages[0].timestamp).toBeGreaterThanOrEqual(before)
      expect(chat.messages[0].timestamp).toBeLessThanOrEqual(after)
    })

    it('should track token count', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      chat.addUserMessage('This is a test message', { tokens: 5 })
      chat.addCharacterMessage('This is a response', { tokens: 4 })

      expect(chat.tokenCount).toBe(9)
    })
  })

  describe('getConversationContext', () => {
    it('should return messages formatted for LLM', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      chat.addUserMessage('Hi')
      chat.addCharacterMessage('Hello!')

      const context = chat.getConversationContext()

      expect(context).toHaveLength(2)
      expect(context[0]).toEqual({ role: 'user', content: 'Hi' })
      expect(context[1]).toEqual({ role: 'assistant', content: 'Hello!' })
    })

    it('should respect context window limit', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      
      // Add many messages
      for (let i = 0; i < 100; i++) {
        chat.addUserMessage(`Message ${i}`, { tokens: 10 })
        chat.addCharacterMessage(`Response ${i}`, { tokens: 10 })
      }

      const context = chat.getConversationContext({ maxTokens: 500 })

      // Should prune older messages to fit limit
      expect(context.length).toBeLessThan(200)
    })

    it('should preserve recent messages when pruning', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      
      for (let i = 0; i < 50; i++) {
        chat.addUserMessage(`Message ${i}`, { tokens: 10 })
        chat.addCharacterMessage(`Response ${i}`, { tokens: 10 })
      }

      const context = chat.getConversationContext({ maxTokens: 100 })

      // Most recent messages should be preserved
      const lastUserMsg = context[context.length - 2]
      expect(lastUserMsg.content).toContain('49')  // Last message number
    })
  })

  describe('persistence', () => {
    it('should serialize to JSON', () => {
      const chat = Chat.create(testCharacter)
      chat.addUserMessage('Test')

      const json = chat.toJSON()

      expect(json.id).toBe(chat.id)
      expect(json.characterName).toBe('TestBot')
      expect(json.messages).toHaveLength(2)
    })

    it('should restore from JSON', () => {
      const original = Chat.create(testCharacter)
      original.addUserMessage('Hello')
      original.addCharacterMessage('Hi there!')

      const json = original.toJSON()
      const restored = Chat.fromJSON(json, testCharacter)

      expect(restored.id).toBe(original.id)
      expect(restored.messages).toHaveLength(3)
      expect(restored.messages[1].content).toBe('Hello')
    })
  })

  describe('metadata', () => {
    it('should track creation time', () => {
      const before = Date.now()
      const chat = Chat.create(testCharacter)
      const after = Date.now()

      expect(chat.createdAt).toBeGreaterThanOrEqual(before)
      expect(chat.createdAt).toBeLessThanOrEqual(after)
    })

    it('should track last activity', async () => {
      const chat = Chat.create(testCharacter)
      const initialActivity = chat.lastActivityAt

      // Small delay to ensure different timestamp
      await new Promise(r => setTimeout(r, 1))
      chat.addUserMessage('New message')

      expect(chat.lastActivityAt).toBeGreaterThanOrEqual(initialActivity)
    })

    it('should support chat naming', () => {
      const chat = Chat.create(testCharacter)
      chat.name = 'My conversation with TestBot'

      expect(chat.name).toBe('My conversation with TestBot')
    })
  })
})