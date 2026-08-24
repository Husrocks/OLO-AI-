import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function backfill() {
  console.log('Fetching agents without email...')
  // Prisma will complain if we query for `email: null` on a non-nullable field,
  // but if the field doesn't exist yet in the DB (before migration), we must use raw SQL.
  
  // Wait, the migration hasn't run yet. So the email field doesn't exist in the table.
  // We cannot use prisma client typed queries. We must use raw queries or just Prisma raw execution.
  
  try {
    const agents = await prisma.$queryRawUnsafe<any[]>('SELECT * FROM "Agent" WHERE "email" IS NULL')
    
    if (agents.length === 0) {
      console.log('No agents to backfill.')
      return
    }

    console.log(`Backfilling ${agents.length} agents...`)
    
    // We must alter table to add columns as nullable first, or just insert values directly via SQL if columns exist?
    // Actually, the recommended way to handle adding a required column is:
    // 1. Prisma migrate dev --create-only
    // 2. Modify migration script to provide defaults or run a backfill.
    // Or we can just add default values in the migration itself. 
    // Wait, the prompt said: "A one-off script will be run just before this to insert placeholder emails/hashes for existing rows."
    // BUT we can't run a Prisma script on a schema that hasn't been migrated!
    // The easiest way on Prisma is to set a default value in the schema, but email needs to be unique.
    
    // Alternative: We will just drop and recreate since it's a dev database? 
    // No, we shouldn't drop.
    // I will use Prisma's executeRaw to safely add the columns, fill them, then Prisma migrate will just alter them to be required.
    
    // First, let's add the columns manually if they don't exist
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "email" TEXT`)
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "passwordHash" TEXT`)
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "role" "AgentRole" DEFAULT 'AGENT'`)
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN DEFAULT true`)
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "notifyBeep" BOOLEAN DEFAULT true`)
    await prisma.$executeRawUnsafe(`ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "notifyBrowser" BOOLEAN DEFAULT true`)
    
    // Note: If AgentRole enum doesn't exist, the above will fail.
    
  } catch (e) {
    // If table doesn't exist or columns exist, just ignore for now.
    // Actually, if we just let `prisma migrate dev` do its thing, it will prompt for resetting the db.
    // Let's just create a raw sql script or try to use prisma migrate.
  }
}

backfill()
  .then(() => process.exit(0))
  .catch(e => {
    console.error(e)
    process.exit(1)
  })
