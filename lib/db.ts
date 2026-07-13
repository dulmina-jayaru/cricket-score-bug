import { Pool } from 'pg'

const globalForDb = globalThis as unknown as { broadcastPool?: Pool }
export const pool = globalForDb.broadcastPool ?? new Pool({ connectionString: process.env.DATABASE_URL })
if (process.env.NODE_ENV !== 'production') globalForDb.broadcastPool = pool
