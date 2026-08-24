import { PrismaClient, LeadStatus, DialerMode, AgentRole, AgentStatus } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting mock data seeding...')

  // 1. Create Mock Agents if they don't exist
  console.log('Creating mock agents...')
  const passwordHash = await bcrypt.hash('password123', 10)
  const agentData = [
    { name: 'Sarah Jenkins', extension: '101', email: 'sarah@olo.ai', role: AgentRole.AGENT, status: AgentStatus.READY },
    { name: 'Michael Chen', extension: '102', email: 'michael@olo.ai', role: AgentRole.AGENT, status: AgentStatus.ON_CALL },
    { name: 'Emily Rodriguez', extension: '103', email: 'emily@olo.ai', role: AgentRole.AGENT, status: AgentStatus.READY },
    { name: 'David Kim', extension: '104', email: 'david@olo.ai', role: AgentRole.MANAGER, status: AgentStatus.OFFLINE },
  ]

  const agents = []
  for (const a of agentData) {
    let agent = await prisma.agent.findUnique({ where: { email: a.email } })
    if (!agent) {
      agent = await prisma.agent.create({
        data: {
          ...a,
          passwordHash,
        },
      })
      console.log(`Created agent: ${a.name}`)
    }
    agents.push(agent)
  }

  // 2. Create Mock Leads if they don't exist
  console.log('Creating mock leads...')
  const leadNames = [
    'Acme Corp', 'Globex Corporation', 'Umbrella Corp', 'Initech', 'Hooli',
    'Vehement Capital', 'Reynholm Industries', 'Soylent Corp', 'Wonka Industries',
    'Wayne Enterprises', 'Stark Industries', 'Oscorp', 'Tyrell Corp', 'Cyberdyne Systems',
    'Dunder Mifflin', 'Saber Corporation', 'Prestige Worldwide', 'Vandelay Industries',
    'Bluth Company', 'E Corp', 'Allsafe Cybersecurity', 'Pied Piper', 'Raviga Capital'
  ]

  const firstNames = ['John', 'Jane', 'Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona', 'George', 'Hannah']
  const lastNames = ['Smith', 'Doe', 'Miller', 'Jones', 'Garcia', 'Rodriguez', 'Wilson', 'Thomas', 'Anderson', 'Taylor']

  const leads = []
  for (let i = 0; i < 50; i++) {
    const name = `${firstNames[i % firstNames.length]} ${lastNames[(i + 3) % lastNames.length]}`
    const company = leadNames[i % leadNames.length]
    const phoneNumber = `+1555${String(1000000 + i).slice(1)}`

    let lead = await prisma.lead.findUnique({ where: { phoneNumber } })
    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          name,
          phoneNumber,
          company,
          notes: `Interested in enterprise voice solutions. Created during mock seeding.`,
          status: LeadStatus.PENDING,
        },
      })
    }
    leads.push(lead)
  }
  console.log(`Ensured ${leads.length} mock leads are present.`)

  // 3. Create Mock Call Logs spanning the last 30 days
  console.log('Creating mock call logs spanning the last 30 days...')
  
  const now = new Date()
  const dispositions = ['INTERESTED', 'CALLBACK', 'VOICEMAIL', 'BUSY', 'NO_ANSWER', 'DNC']
  const modes = [DialerMode.SCREENER, DialerMode.AI_AGENT]

  let totalLogsCreated = 0

  for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
    const targetDate = new Date(now)
    targetDate.setDate(now.getDate() - dayOffset)
    
    // Generate a random number of calls for this day (10 to 30)
    // Weekends (Saturday/Sunday) have fewer/no calls for a realistic look
    const dayOfWeek = targetDate.getDay()
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
    const callCount = isWeekend ? Math.floor(Math.random() * 4) : 12 + Math.floor(Math.random() * 15)

    for (let c = 0; c < callCount; c++) {
      // Pick random lead and agent
      const lead = leads[Math.floor(Math.random() * leads.length)]
      const agent = agents[Math.floor(Math.random() * agents.length)]
      
      const mode = modes[Math.random() > 0.4 ? 1 : 0]
      const disposition = dispositions[Math.floor(Math.random() * dispositions.length)]
      
      // Random call duration
      let callDuration = null
      if (disposition === 'INTERESTED' || disposition === 'CALLBACK') {
        callDuration = 90 + Math.floor(Math.random() * 300) // 1.5 to 6.5 mins
      } else if (disposition === 'VOICEMAIL') {
        callDuration = 20 + Math.floor(Math.random() * 20) // 20-40 secs
      } else if (disposition === 'BUSY' || disposition === 'NO_ANSWER') {
        callDuration = 0
      } else {
        callDuration = 30 + Math.floor(Math.random() * 60)
      }

      // Random hours of day (business hours: 8 AM to 6 PM)
      const callHour = 8 + Math.floor(Math.random() * 10)
      const callMin = Math.floor(Math.random() * 60)
      const calledAt = new Date(targetDate)
      calledAt.setHours(callHour, callMin, 0, 0)

      await prisma.callLog.create({
        data: {
          leadId: lead.id,
          agentId: Math.random() > 0.3 ? agent.id : null,
          mode,
          disposition,
          callDuration,
          calledAt,
          sessionId: `sess_${Math.random().toString(36).substring(2, 11)}`,
          transcript: disposition === 'INTERESTED' ? 'AI: Hello! Are you interested in OLO? Lead: Yes, tell me more.' : null,
        },
      })
      totalLogsCreated++
    }
  }

  console.log(`🎉 Seeding finished! Created ${totalLogsCreated} call log entries.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
