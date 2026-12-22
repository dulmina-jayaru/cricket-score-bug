import { pgTable, text, integer, jsonb, timestamp } from 'drizzle-orm/pg-core'
import type { CareerStats, PlayerRole, BattingStyle, BowlingStyle } from './cricket'

export const profiles = pgTable('broadcast_players', {
  id: text('id').primaryKey(), name: text('name').notNull(), country: text('country'),
  role: text('role').$type<PlayerRole>().notNull(), jersey: integer('jersey'),
  battingStyle: text('batting_style').$type<BattingStyle>(), bowlingStyle: text('bowling_style').$type<BowlingStyle>(),
  imageUrl: text('image_url'), stats: jsonb('career_stats').$type<CareerStats>().notNull(),
  updatedAt: timestamp('updated_at', {withTimezone:true}).defaultNow(),
})
