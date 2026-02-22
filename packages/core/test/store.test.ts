import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { Store } from '../src/store.js'
import { Character } from '../src/character.js'
import { Chat } from '../src/chat.js'
import { unlinkSync, mkdirSync, existsSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

describe('Store', () => {
  let store: Store
  let testDir: string

  beforeEach(() => {
    testDir = join(tmpdir(), `rpchat-test-${Date.now()}`)
    mkdirSync(testDir, { recursive: true })
    store = new Store(join(testDir, 'test.db'))
  })

  afterEach(() => {
    store.close()
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true })
    }
  })

  describe('characters', () => {
    it('should save and load characters', () => {
      const character = new Character({
        name: 'Stored',
        description: 'A stored character',
        personality: 'Persistent',
        scenario: 'Database',
        firstMessage: 'I am stored!',
        exampleDialogues: [],
        systemPrompt: '',
        tags: ['stored'],
        creator: 'Test',
        characterVersion: '1.0',
      })

      store.saveCharacter(character)
      const loaded = store.getCharacter('Stored')

      expect(loaded).toBeDefined()
      expect(loaded!.name).toBe('Stored')
      expect(loaded!.description).toBe('A stored character')
    })

    it('should list all characters', () => {
      const char1 = new Character({ name: 'Char1', description: '', personality: '', scenario: '', firstMessage: '', exampleDialogues: [], systemPrompt: '', tags: [], creator: '', characterVersion: '1.0' })
      const char2 = new Character({ name: 'Char2', description: '', personality: '', scenario: '', firstMessage: '', exampleDialogues: [], systemPrompt: '', tags: [], creator: '', characterVersion: '1.0' })

      store.saveCharacter(char1)
      store.saveCharacter(char2)

      const all = store.listCharacters()

      expect(all).toHaveLength(2)
      expect(all.map(c => c.name)).toContain('Char1')
      expect(all.map(c => c.name)).toContain('Char2')
    })

    it('should delete character', () => {
      const character = new Character({ name: 'ToDelete', description: '', personality: '', scenario: '', firstMessage: '', exampleDialogues: [], systemPrompt: '', tags: [], creator: '', characterVersion: '1.0' })
      store.saveCharacter(character)

      store.deleteCharacter('ToDelete')

      expect(store.getCharacter('ToDelete')).toBeUndefined()
    })

    it('should update existing character', () => {
      const character = new Character({ name: 'ToUpdate', description: 'Original', personality: '', scenario: '', firstMessage: '', exampleDialogues: [], systemPrompt: '', tags: [], creator: '', characterVersion: '1.0' })
      store.saveCharacter(character)

      const updated = new Character({ name: 'ToUpdate', description: 'Updated', personality: '', scenario: '', firstMessage: '', exampleDialogues: [], systemPrompt: '', tags: [], creator: '', characterVersion: '1.0' })
      store.saveCharacter(updated)

      const loaded = store.getCharacter('ToUpdate')
      expect(loaded!.description).toBe('Updated')
    })
  })

  describe('chats', () => {
    let testCharacter: Character

    beforeEach(() => {
      testCharacter = new Character({
        name: 'ChatBot',
        description: 'Test',
        personality: '',
        scenario: '',
        firstMessage: 'Hello!',
        exampleDialogues: [],
        systemPrompt: '',
        tags: [],
        creator: '',
        characterVersion: '1.0',
      })
      store.saveCharacter(testCharacter)
    })

    it('should save and load chats', () => {
      const chat = Chat.create(testCharacter)
      chat.addUserMessage('Test message')

      store.saveChat(chat)
      const loaded = store.getChat(chat.id)

      expect(loaded).toBeDefined()
      expect(loaded!.messages).toHaveLength(2)
    })

    it('should list chats for a character', () => {
      const chat1 = Chat.create(testCharacter)
      const chat2 = Chat.create(testCharacter)

      store.saveChat(chat1)
      store.saveChat(chat2)

      const chats = store.listChats(testCharacter.name)

      expect(chats).toHaveLength(2)
    })

    it('should delete chat', () => {
      const chat = Chat.create(testCharacter)
      store.saveChat(chat)

      store.deleteChat(chat.id)

      expect(store.getChat(chat.id)).toBeUndefined()
    })

    it('should persist messages correctly', () => {
      const chat = Chat.create(testCharacter, { includeFirstMessage: false })
      chat.addUserMessage('User says hi')
      chat.addCharacterMessage('Character responds')
      chat.addUserMessage('User continues')

      store.saveChat(chat)
      const loaded = store.getChat(chat.id)

      expect(loaded!.messages).toHaveLength(3)
      expect(loaded!.messages[0].role).toBe('user')
      expect(loaded!.messages[1].role).toBe('character')
      expect(loaded!.messages[2].role).toBe('user')
    })
  })

  describe('export/import', () => {
    it('should export character to file', () => {
      const character = new Character({
        name: 'Export',
        description: 'Export test',
        personality: '',
        scenario: '',
        firstMessage: '',
        exampleDialogues: [],
        systemPrompt: '',
        tags: [],
        creator: '',
        characterVersion: '1.0',
      })

      const exportPath = join(testDir, 'export.json')
      store.exportCharacter(character, exportPath)

      const loaded = store.importCharacter(exportPath)
      expect(loaded.name).toBe('Export')
    })

    it('should import TavernAI card', async () => {
      const tavernCard = {
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
          name: 'Imported',
          description: 'From TavernAI',
        },
      }

      const importPath = join(testDir, 'tavern-card.json')
      const { writeFileSync } = await import('fs')
      writeFileSync(importPath, JSON.stringify(tavernCard))

      const character = store.importCharacter(importPath)
      expect(character.name).toBe('Imported')
    })
  })
})