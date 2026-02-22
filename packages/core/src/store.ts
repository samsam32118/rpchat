import Database from 'better-sqlite3'
import { Character, TavernCard } from './character.js'
import { Chat } from './chat.js'
import { Message } from './message.js'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { mkdirSync } from 'fs'

/**
 * Store manages persistence for characters and chats using SQLite
 */
export class Store {
  private db: Database.Database
  private dbPath: string

  constructor(dbPath: string) {
    // Ensure directory exists
    const dir = dirname(dbPath)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }

    this.dbPath = dbPath
    this.db = new Database(dbPath)
    this._initialize()
  }

  /**
   * Initialize database schema
   */
  private _initialize(): void {
    // Characters table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS characters (
        name TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at INTEGER DEFAULT (strftime('%s', 'now')),
        updated_at INTEGER DEFAULT (strftime('%s', 'now'))
      )
    `)

    // Chats table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        character_name TEXT NOT NULL,
        name TEXT DEFAULT '',
        messages TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        last_activity_at INTEGER NOT NULL,
        token_count INTEGER DEFAULT 0,
        FOREIGN KEY (character_name) REFERENCES characters(name)
      )
    `)

    // Create indexes
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_chats_character ON chats(character_name)
    `)
  }

  // ==================== Characters ====================

  /**
   * Save a character to the database
   */
  saveCharacter(character: Character): void {
    const stmt = this.db.prepare(`
      INSERT INTO characters (name, data, updated_at)
      VALUES (?, ?, strftime('%s', 'now'))
      ON CONFLICT(name) DO UPDATE SET
        data = excluded.data,
        updated_at = strftime('%s', 'now')
    `)

    stmt.run(character.name, JSON.stringify(character.toJSON()))
  }

  /**
   * Get a character by name
   */
  getCharacter(name: string): Character | undefined {
    const stmt = this.db.prepare('SELECT data FROM characters WHERE name = ?')
    const row = stmt.get(name) as { data: string } | undefined

    if (!row) return undefined

    return Character.fromJSON(JSON.parse(row.data))
  }

  /**
   * List all characters
   */
  listCharacters(): Character[] {
    const stmt = this.db.prepare('SELECT data FROM characters ORDER BY name')
    const rows = stmt.all() as { data: string }[]

    return rows.map(row => Character.fromJSON(JSON.parse(row.data)))
  }

  /**
   * Delete a character by name
   */
  deleteCharacter(name: string): void {
    const stmt = this.db.prepare('DELETE FROM characters WHERE name = ?')
    stmt.run(name)
  }

  // ==================== Chats ====================

  /**
   * Save a chat to the database
   */
  saveChat(chat: Chat): void {
    const stmt = this.db.prepare(`
      INSERT INTO chats (id, character_name, name, messages, created_at, last_activity_at, token_count)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        messages = excluded.messages,
        last_activity_at = excluded.last_activity_at,
        token_count = excluded.token_count
    `)

    const state = chat.toJSON()
    stmt.run(
      state.id,
      state.characterName,
      state.name,
      JSON.stringify(state.messages),
      state.createdAt,
      state.lastActivityAt,
      state.tokenCount
    )
  }

  /**
   * Get a chat by ID
   */
  getChat(id: string, character: Character): Chat | undefined {
    const stmt = this.db.prepare('SELECT * FROM chats WHERE id = ?')
    const row = stmt.get(id) as {
      id: string
      character_name: string
      name: string
      messages: string
      created_at: number
      last_activity_at: number
      token_count: number
    } | undefined

    if (!row) return undefined

    return Chat.fromJSON(
      {
        id: row.id,
        characterName: row.character_name,
        name: row.name,
        messages: JSON.parse(row.messages),
        createdAt: row.created_at,
        lastActivityAt: row.last_activity_at,
        tokenCount: row.token_count,
      },
      character
    )
  }

  /**
   * Get a chat by ID with automatic character lookup
   */
  getChatWithCharacter(id: string): { chat: Chat; character: Character } | undefined {
    const stmt = this.db.prepare(`
      SELECT c.data as character_data, ch.* 
      FROM chats ch
      JOIN characters c ON ch.character_name = c.name
      WHERE ch.id = ?
    `)
    const row = stmt.get(id) as {
      character_data: string
      id: string
      character_name: string
      name: string
      messages: string
      created_at: number
      last_activity_at: number
      token_count: number
    } | undefined

    if (!row) return undefined

    const character = Character.fromJSON(JSON.parse(row.character_data))
    const chat = Chat.fromJSON(
      {
        id: row.id,
        characterName: row.character_name,
        name: row.name,
        messages: JSON.parse(row.messages),
        createdAt: row.created_at,
        lastActivityAt: row.last_activity_at,
        tokenCount: row.token_count,
      },
      character
    )

    return { chat, character }
  }

  /**
   * List all chats for a character
   */
  listChats(characterName: string): Chat[] {
    const character = this.getCharacter(characterName)
    if (!character) return []

    const stmt = this.db.prepare('SELECT * FROM chats WHERE character_name = ? ORDER BY last_activity_at DESC')
    const rows = stmt.all(characterName) as {
      id: string
      character_name: string
      name: string
      messages: string
      created_at: number
      last_activity_at: number
      token_count: number
    }[]

    return rows.map(row =>
      Chat.fromJSON(
        {
          id: row.id,
          characterName: row.character_name,
          name: row.name,
          messages: JSON.parse(row.messages),
          createdAt: row.created_at,
          lastActivityAt: row.last_activity_at,
          tokenCount: row.token_count,
        },
        character
      )
    )
  }

  /**
   * List all chats (with character names only)
   */
  listAllChats(): Array<{ id: string; characterName: string; name: string; lastActivityAt: number }> {
    const stmt = this.db.prepare('SELECT id, character_name, name, last_activity_at FROM chats ORDER BY last_activity_at DESC')
    const rows = stmt.all() as {
      id: string
      character_name: string
      name: string
      last_activity_at: number
    }[]

    return rows.map(row => ({
      id: row.id,
      characterName: row.character_name,
      name: row.name,
      lastActivityAt: row.last_activity_at,
    }))
  }

  /**
   * Delete a chat by ID
   */
  deleteChat(id: string): void {
    const stmt = this.db.prepare('DELETE FROM chats WHERE id = ?')
    stmt.run(id)
  }

  // ==================== Import/Export ====================

  /**
   * Export a character to a file
   */
  exportCharacter(character: Character, filePath: string): void {
    writeFileSync(filePath, JSON.stringify(character.toTavernCard(), null, 2))
  }

  /**
   * Import a character from a file
   * Supports both TavernAI format and internal format
   */
  importCharacter(filePath: string): Character {
    const content = readFileSync(filePath, 'utf-8')
    const data = JSON.parse(content)

    let character: Character

    // Check if it's a TavernAI card
    if (data.spec === 'chara_card_v2') {
      character = Character.fromTavernCard(data as TavernCard)
    } else {
      // Assume internal format
      character = Character.fromJSON(data)
    }

    // Save to database
    this.saveCharacter(character)

    return character
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.db.close()
  }
}