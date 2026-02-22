import { describe, it, expect, beforeEach } from 'vitest'
import { Character, TavernCard, CharacterValidator } from '../src/character.js'

describe('Character', () => {
  describe('fromTavernCard', () => {
    it('should load from TavernAI card format', () => {
      const tavernCard: TavernCard = {
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
          name: 'Luna',
          description: 'A mystical moon priestess',
          personality: 'Wise, mysterious, gentle',
          scenario: 'A sacred temple under the moonlight',
          first_mes: 'Welcome, traveler. The moon has guided you here.',
          mes_example: '<START>\n{{user}}: Who are you?\n{{char}}: I am Luna, keeper of lunar secrets.',
        },
      }

      const character = Character.fromTavernCard(tavernCard)

      expect(character.name).toBe('Luna')
      expect(character.description).toBe('A mystical moon priestess')
      expect(character.personality).toBe('Wise, mysterious, gentle')
      expect(character.scenario).toBe('A sacred temple under the moonlight')
      expect(character.firstMessage).toBe('Welcome, traveler. The moon has guided you here.')
    })

    it('should handle minimal card with only name', () => {
      const minimalCard: TavernCard = {
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
          name: 'Simple Character',
        },
      }

      const character = Character.fromTavernCard(minimalCard)

      expect(character.name).toBe('Simple Character')
      expect(character.description).toBe('')
      expect(character.firstMessage).toBe('')
    })

    it('should parse example dialogues correctly', () => {
      const card: TavernCard = {
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
          name: 'Test',
          mes_example: '<START>\n{{user}}: Hello\n{{char}}: Hi there!\n<START>\n{{user}}: Bye\n{{char}}: See you!',
        },
      }

      const character = Character.fromTavernCard(card)

      expect(character.exampleDialogues).toHaveLength(2)
      expect(character.exampleDialogues[0]).toEqual({
        user: 'Hello',
        character: 'Hi there!',
      })
    })
  })

  describe('validation', () => {
    it('should validate required fields', () => {
      const result = CharacterValidator.validate({
        name: '',
        description: 'Test',
      })

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('name is required')
    })

    it('should accept valid character', () => {
      const result = CharacterValidator.validate({
        name: 'Valid Character',
        description: 'A test character',
      })

      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })
  })

  describe('toJSON/fromJSON', () => {
    it('should serialize to JSON', () => {
      const character = new Character({
        name: 'Test',
        description: 'A test character',
        personality: 'Friendly',
        scenario: 'Testing',
        firstMessage: 'Hello!',
        exampleDialogues: [{ user: 'Hi', character: 'Hello!' }],
        systemPrompt: 'You are Test.',
        tags: ['test'],
        creator: 'Rivbot',
        characterVersion: '1.0',
      })

      const json = character.toJSON()

      expect(json.name).toBe('Test')
      expect(json.description).toBe('A test character')
    })

    it('should deserialize from JSON', () => {
      const json = {
        name: 'Restored',
        description: 'A restored character',
        personality: 'Kind',
        scenario: 'Restoration',
        firstMessage: 'I am back!',
        exampleDialogues: [],
        systemPrompt: '',
        tags: [],
        creator: '',
        characterVersion: '1.0',
      }

      const character = Character.fromJSON(json)

      expect(character.name).toBe('Restored')
      expect(character.description).toBe('A restored character')
    })
  })

  describe('toTavernCard', () => {
    it('should export to TavernAI card format', () => {
      const character = new Character({
        name: 'Export',
        description: 'Test export',
        personality: 'Testy',
        scenario: 'Export land',
        firstMessage: 'Exporting...',
        exampleDialogues: [],
        systemPrompt: '',
        tags: ['export'],
        creator: 'Test',
        characterVersion: '1.0',
      })

      const card = character.toTavernCard()

      expect(card.spec).toBe('chara_card_v2')
      expect(card.spec_version).toBe('2.0')
      expect(card.data.name).toBe('Export')
    })
  })

  describe('buildSystemPrompt', () => {
    it('should build character system prompt', () => {
      const character = new Character({
        name: 'Alice',
        description: 'A curious girl',
        personality: 'Curious, brave, kind',
        scenario: 'Wonderland',
        firstMessage: "Where am I?",
        exampleDialogues: [
          { user: "Who are you?", character: "I'm Alice!" },
        ],
        systemPrompt: '',
        tags: [],
        creator: '',
        characterVersion: '1.0',
      })

      const prompt = character.buildSystemPrompt()

      expect(prompt).toContain('You are Alice')
      expect(prompt).toContain('Curious, brave, kind')
      expect(prompt).toContain('Wonderland')
      expect(prompt).toContain("Who are you?")
      expect(prompt).toContain("I'm Alice!")
    })

    it('should include custom system prompt', () => {
      const character = new Character({
        name: 'Custom',
        description: '',
        personality: '',
        scenario: '',
        firstMessage: '',
        exampleDialogues: [],
        systemPrompt: 'Always speak in rhymes.',
        tags: [],
        creator: '',
        characterVersion: '1.0',
      })

      const prompt = character.buildSystemPrompt()

      expect(prompt).toContain('Always speak in rhymes.')
    })
  })
})