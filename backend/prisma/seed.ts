import { PrismaClient, LeadStatus, RuleAction } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const defaultRules = [
    {
      statusKey: LeadStatus.VOICEMAIL,
      label:     'Voicemail',
      emoji:     '☎️',
      keywords:  ['leave a message', 'voicemail', 'not available', 'at the tone', 'record your message'],
      action:    RuleAction.SKIP_7_DAYS,
    },
    {
      statusKey: LeadStatus.INTERESTED,
      label:     'Interested',
      emoji:     '✅',
      keywords:  ['sounds good', 'send me', 'tell me more', 'how does it work', 'interested'],
      action:    RuleAction.NOTIFY_MANAGER,
    },
    {
      statusKey: LeadStatus.CALLBACK,
      label:     'Callback',
      emoji:     '📅',
      keywords:  ['call me back', 'later', 'busy', 'next week', 'tomorrow', 'not a good time'],
      action:    RuleAction.SCHEDULE_CALLBACK,
    },
    {
      statusKey: LeadStatus.DNC,
      label:     'Do Not Call',
      emoji:     '🛑',
      keywords:  ['do not call', 'take me off', 'stop calling', 'not interested', 'remove me'],
      action:    RuleAction.BLACKLIST,
    },
    {
      statusKey: LeadStatus.JUNK,
      label:     'Junk',
      emoji:     '👻',
      keywords:  ['wrong number', 'no one here by that name', 'not in service', 'disconnected'],
      action:    RuleAction.REMOVE_FROM_QUEUE,
    },
  ]

  console.log('Seeding default status rules...')

  for (const rule of defaultRules) {
    // Upsert by matching on label and statusKey so we don't duplicate on re-runs
    const existing = await prisma.statusRule.findFirst({
      where: {
        label:     rule.label,
        statusKey: rule.statusKey,
      }
    })
    
    if (!existing) {
      await prisma.statusRule.create({
        data: {
          ...rule,
          isCustom: false,
          isActive: true,
        }
      })
    } else {
      // Keep it up to date but preserve keywords if changed? 
      // For seed, we'll just update the basic fields if we want, but let's avoid overwriting keywords
      await prisma.statusRule.update({
        where: { id: existing.id },
        data: {
          action: rule.action,
        }
      })
    }
  }

  console.log('Seeding complete.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
