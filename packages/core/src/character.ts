/**
 * TavernAI character card format (V2 spec)
 */
export interface TavernCard {
  spec: 'chara_card_v2'
  spec_version: '2.0'
  data: {
    name: string
    description?: string
    personality?: string
    scenario?: string
    first_mes?: string
    mes_example?: string
    system_prompt?: string
    tags?: string[]
    creator?: string
    character_version?: string
    [key: string]: any
  }
}

/**
 * Parsed example dialogue
 */
export interface ExampleDialogue {
  user: string
  character: string
}

/**
 * Character data for internal representation
 */
export interface CharacterData {
  name: string
  description: string
  personality: string
  scenario: string
  firstMessage: string
  exampleDialogues: ExampleDialogue[]
  systemPrompt: string
  tags: string[]
  creator: string
  characterVersion: string
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean
  errors: string[]
}

/**
 * Character validator
 */
export const CharacterValidator = {
  validate(data: Partial<CharacterData>): ValidationResult {
    const errors: string[] = []

    if (!data.name || data.name.trim() === '') {
      errors.push('name is required')
    }

    return {
      valid: errors.length === 0,
      errors,
    }
  },
}

/**
 * Character represents a roleplay character with all its attributes
 */
export class Character implements CharacterData {
  name: string
  description: string
  personality: string
  scenario: string
  firstMessage: string
  exampleDialogues: ExampleDialogue[]
  systemPrompt: string
  tags: string[]
  creator: string
  characterVersion: string

  constructor(data: CharacterData) {
    this.name = data.name
    this.description = data.description ?? ''
    this.personality = data.personality ?? ''
    this.scenario = data.scenario ?? ''
    this.firstMessage = data.firstMessage ?? ''
    this.exampleDialogues = data.exampleDialogues ?? []
    this.systemPrompt = data.systemPrompt ?? ''
    this.tags = data.tags ?? []
    this.creator = data.creator ?? ''
    this.characterVersion = data.characterVersion ?? '1.0'
  }

  /**
   * Create a Character from a TavernAI card format
   */
  static fromTavernCard(card: TavernCard): Character {
    const data = card.data

    return new Character({
      name: data.name,
      description: data.description ?? '',
      personality: data.personality ?? '',
      scenario: data.scenario ?? '',
      firstMessage: data.first_mes ?? '',
      exampleDialogues: parseExampleDialogues(data.mes_example ?? ''),
      systemPrompt: data.system_prompt ?? '',
      tags: data.tags ?? [],
      creator: data.creator ?? '',
      characterVersion: data.character_version ?? '1.0',
    })
  }

  /**
   * Create a Character from JSON (internal format)
   */
  static fromJSON(json: any): Character {
    return new Character({
      name: json.name,
      description: json.description ?? '',
      personality: json.personality ?? '',
      scenario: json.scenario ?? '',
      firstMessage: json.firstMessage ?? '',
      exampleDialogues: json.exampleDialogues ?? [],
      systemPrompt: json.systemPrompt ?? '',
      tags: json.tags ?? [],
      creator: json.creator ?? '',
      characterVersion: json.characterVersion ?? '1.0',
    })
  }

  /**
   * Export to TavernAI card format
   */
  toTavernCard(): TavernCard {
    return {
      spec: 'chara_card_v2',
      spec_version: '2.0',
      data: {
        name: this.name,
        description: this.description,
        personality: this.personality,
        scenario: this.scenario,
        first_mes: this.firstMessage,
        mes_example: serializeExampleDialogues(this.exampleDialogues),
        system_prompt: this.systemPrompt,
        tags: this.tags,
        creator: this.creator,
        character_version: this.characterVersion,
      },
    }
  }

  /**
   * Serialize to JSON (internal format)
   */
  toJSON(): any {
    return {
      name: this.name,
      description: this.description,
      personality: this.personality,
      scenario: this.scenario,
      firstMessage: this.firstMessage,
      exampleDialogues: this.exampleDialogues,
      systemPrompt: this.systemPrompt,
      tags: this.tags,
      creator: this.creator,
      characterVersion: this.characterVersion,
    }
  }

  /**
   * Build the system prompt for the LLM
   * This creates a comprehensive prompt that instructs the LLM to roleplay as this character
   */
  buildSystemPrompt(): string {
    const parts: string[] = []

    // Core identity
    parts.push(`You are ${this.name}.`)

    // Description
    if (this.description) {
      parts.push(`\nDescription: ${this.description}`)
    }

    // Personality
    if (this.personality) {
      parts.push(`\nPersonality: ${this.personality}`)
    }

    // Scenario
    if (this.scenario) {
      parts.push(`\nScenario: ${this.scenario}`)
    }

    // Example dialogues
    if (this.exampleDialogues.length > 0) {
      parts.push('\nExample dialogues:')
      for (const dialogue of this.exampleDialogues) {
        parts.push(`User: ${dialogue.user}`)
        parts.push(`${this.name}: ${dialogue.character}`)
      }
    }

    // Custom system prompt
    if (this.systemPrompt) {
      parts.push(`\n${this.systemPrompt}`)
    }

    // Roleplay instructions
    parts.push(`\nStay in character as ${this.name}. Respond in first person. Do not break character.`)

    return parts.join('\n')
  }
}

/**
 * Parse example dialogues from TavernAI format
 * Format: <START>\n{{user}}: ...\n{{char}}: ...
 */
function parseExampleDialogues(text: string): ExampleDialogue[] {
  const dialogues: ExampleDialogue[] = []

  if (!text.trim()) return dialogues

  // Split by <START> markers
  const blocks = text.split(/<START>/i).filter(b => b.trim())

  for (const block of blocks) {
    const lines = block.trim().split('\n').filter(l => l.trim())
    let currentUser = ''
    let currentChar = ''

    for (const line of lines) {
      const userMatch = line.match(/\{\{user\}\}:\s*(.+)/i)
      const charMatch = line.match(/\{\{char\}\}:\s*(.+)/i)

      if (userMatch) {
        if (currentUser && currentChar) {
          dialogues.push({ user: currentUser, character: currentChar })
        }
        currentUser = userMatch[1].trim()
        currentChar = ''
      } else if (charMatch) {
        currentChar = charMatch[1].trim()
      }
    }

    // Add the last dialogue in the block
    if (currentUser && currentChar) {
      dialogues.push({ user: currentUser, character: currentChar })
    }
  }

  return dialogues
}

/**
 * Serialize example dialogues back to TavernAI format
 */
function serializeExampleDialogues(dialogues: ExampleDialogue[]): string {
  if (dialogues.length === 0) return ''

  return dialogues
    .map(d => `<START>\n{{user}}: ${d.user}\n{{char}}: ${d.character}`)
    .join('\n')
}