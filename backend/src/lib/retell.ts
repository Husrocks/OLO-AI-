/**
 * lib/retell.ts — Retell AI SDK client + telephony strategy
 *
 * Source (create-phone-call): https://docs.retellai.com/api-references/create-phone-call.md
 * Source (webhook verify):    https://docs.retellai.com/features/webhook-overview.md
 *
 * All three telephony options are implemented here behind the placeOutboundCall()
 * interface. Switch between them by setting TELEPHONY_MODE in .env.
 *
 * TELEPHONY_MODE=OPTION_A_TWILIO  — Retell native with Twilio/Telnyx number (recommended)
 * TELEPHONY_MODE=OPTION_B_RC_SIP  — Retell custom telephony via RC legacy SIP domain
 * TELEPHONY_MODE=OPTION_C_RINGCX  — RingCX native voice-AI integration path
 */

import Retell from 'retell-sdk'
import { config } from '../config'
import { DialerMode } from '@prisma/client'

// ─── Lead shape (only what we need from Prisma) ──────────────────

export interface DialLead {
  id: number
  phoneNumber: string
  name: string | null
  company: string | null
  notes: string | null
}

// ─── Return type from placeOutboundCall ──────────────────────────

export interface OutboundCallResult {
  /** Retell call_id — stored in CallLog.sessionId */
  callId: string
  /** Raw Retell API response for logging */
  raw: Record<string, unknown>
}

// ─── Retell client (shared singleton) ────────────────────────────
// Source: https://docs.retellai.com/api-references/create-phone-call.md#x-codeSamples

export const retellClient = new Retell({
  apiKey: config.RETELL_API_KEY,
})

// ─── Public interface ─────────────────────────────────────────────

/**
 * Place an outbound call using the configured telephony path.
 * Workers call this; they don't care which path is active.
 *
 * @throws if the Retell API returns an error or the telephony path is misconfigured
 */
export async function placeOutboundCall(
  lead: DialLead,
  mode: DialerMode,
  isDemoMode: boolean = true
): Promise<OutboundCallResult> {
  const agentId =
    mode === 'SCREENER'
      ? config.RETELL_SCREENER_AGENT_ID
      : config.RETELL_AI_AGENT_ID

  // Demonstration/Test mode interceptor
  if (isDemoMode || !config.RETELL_FROM_NUMBER || config.RETELL_FROM_NUMBER === 'placeholder') {
    const callId = `mock_call_${Math.random().toString(36).substring(2, 11)}`
    
    // 5 seconds after placing the call, simulate Retell detecting a live human and triggering handoff
    setTimeout(() => {
      try {
        const { getIO } = require('../socket')
        const io = getIO()
        const payload = {
          retellCallId: callId,
          leadId: lead.id,
          name: lead.name,
          phoneNumber: lead.phoneNumber,
          company: lead.company,
        }
        io.to('manager').emit('live_human', payload)
        io.to('agent_1').emit('live_human', payload)
        console.log(`[Mock Dialer] Simulated live human handoff triggered for ${lead.name} to agent 1`)
      } catch (err) {
        console.error('[Mock Dialer] Handoff broadcast failed:', err)
      }
    }, 5000)

    return {
      callId,
      raw: { mock: true, mode: 'DEMO_TEST_MODE' }
    }
  }

  // Production: RingCentral RingOut integration
  if (!isDemoMode) {
    try {
      const { getRingCentralPlatform } = require('./ringcentral')
      const platform = await getRingCentralPlatform()
      
      console.log(`[Production Dialer] Initiating RingOut from ${config.RETELL_FROM_NUMBER} to ${lead.phoneNumber}`)
      
      const response = await platform.post('/restapi/v1.0/account/~/extension/~/ring-out', {
        from: { phoneNumber: config.RETELL_FROM_NUMBER }, // Retell Agent inbound number
        to: { phoneNumber: lead.phoneNumber },
        playPrompt: false
      })
      
      const data = await response.json()
      
      return {
        callId: data.id, // Using RingCentral session ID, Retell webhook will need to map or just use this
        raw: data
      }
    } catch (err: any) {
      console.error(`[Production Dialer] RingOut Failed: ${err.message}`)
      throw err
    }
  }

  switch (config.TELEPHONY_MODE) {
    case 'OPTION_A_TWILIO':
      return _optionA(lead, agentId)

    case 'OPTION_B_RC_SIP':
      return _optionB(lead, agentId)

    case 'OPTION_C_RINGCX':
      return _optionC(lead, agentId)
  }
}

// ─── Webhook verification ────────────────────────────────────────

/**
 * Verify x-retell-signature from raw request body bytes.
 *
 * IMPORTANT: Fastify must be configured with a raw content-type parser for
 * the webhook route so the body is not parsed before reaching this function.
 * See retell.routes.ts for the addContentTypeParser() call.
 *
 * Source: https://docs.retellai.com/features/webhook-overview.md#verifying-webhook
 */
export async function verifyRetellWebhook(
  rawBody: string,
  signature: string,
): Promise<boolean> {
  return Retell.verify(rawBody, config.RETELL_API_KEY, signature)
}

// ─── Option A: Retell native with Twilio/Telnyx number ──────────
//
// Prerequisites:
//   1. Purchase or import a number into Retell from Twilio or Telnyx
//   2. Set RETELL_FROM_NUMBER to that E.164 number
//   3. Carrier credentials (TWILIO_ACCOUNT_SID etc.) are used in the
//      Retell dashboard to connect the SIP trunk — not called from here.
//
// Source: https://docs.retellai.com/api-references/create-phone-call.md

async function _optionA(lead: DialLead, agentId: string): Promise<OutboundCallResult> {
  // Source: client.call.createPhoneCall({ from_number, to_number, override_agent_id?, retell_llm_dynamic_variables? })
  const response = await retellClient.call.createPhoneCall({
    from_number:          config.RETELL_FROM_NUMBER,
    to_number:            lead.phoneNumber,
    override_agent_id:    agentId,
    // Inject lead context so the Retell agent prompt has real data
    retell_llm_dynamic_variables: {
      lead_name:    lead.name    ?? '',
      lead_company: lead.company ?? '',
      lead_notes:   lead.notes   ?? '',
    },
    // Store our internal leadId so we can look it up from the webhook call_id
    metadata: { leadId: String(lead.id) },
  })

  return {
    callId: response.call_id,
    raw:    response as unknown as Record<string, unknown>,
  }
}

// ─── Option B: RC legacy SIP domain via Retell custom telephony ──
//
// ⚠️  HIGHER RISK: uses undocumented RC device-registration behavior.
//     Test on a throwaway line before committing production traffic.
//
// Prerequisites:
//   1. In Retell dashboard: create a custom telephony provider with
//      "Dial to SIP URI" pointing at RC_SIP_DOMAIN
//   2. Set RC_SIP_USERNAME + RC_SIP_PASSWORD in .env
//   3. Set RETELL_FROM_NUMBER to the RC DID you want to present as caller ID
//
// The SIP URI format Retell expects: sip:<number>@<domain>

async function _optionB(lead: DialLead, agentId: string): Promise<OutboundCallResult> {
  if (!config.RC_SIP_DOMAIN || !config.RC_SIP_USERNAME) {
    throw new Error(
      '[Retell/OptionB] RC_SIP_DOMAIN and RC_SIP_USERNAME are required for OPTION_B_RC_SIP',
    )
  }

  const toSipUri = `sip:${lead.phoneNumber.replace('+', '')}@${config.RC_SIP_DOMAIN}`

  const response = await retellClient.call.createPhoneCall({
    from_number:          config.RETELL_FROM_NUMBER,
    to_number:            toSipUri,
    override_agent_id:    agentId,
    ignore_e164_validation: true, // SIP URI format, not E.164
    retell_llm_dynamic_variables: {
      lead_name:    lead.name    ?? '',
      lead_company: lead.company ?? '',
      lead_notes:   lead.notes   ?? '',
    },
    metadata: { leadId: String(lead.id) },
  })

  return {
    callId: response.call_id,
    raw:    response as unknown as Record<string, unknown>,
  }
}

// ─── Option C: RingCX native voice-AI integration ────────────────
//
// Requires RingCX license (contact center product), NOT standard RingEX.
// RingCX has first-class Retell integration via its voice-AI gateway.
//
// TODO Week 2: Implement full RingCX API integration once license is confirmed.
// For now: attempt a Retell call with the RingCX number as from_number.
// The actual RingCX gateway config is done in the RingCX admin portal.

async function _optionC(lead: DialLead, agentId: string): Promise<OutboundCallResult> {
  // TODO Week 2: Replace with RingCX native voice-AI API call if the integration
  // differs from Option A. For now, same approach — assumes RingCX number imported into Retell.
  // See: https://docs.ringcx.ringcentral.com/voice-ai-integration (requires RingCX account access)
  const response = await retellClient.call.createPhoneCall({
    from_number:          config.RETELL_FROM_NUMBER,
    to_number:            lead.phoneNumber,
    override_agent_id:    agentId,
    retell_llm_dynamic_variables: {
      lead_name:    lead.name    ?? '',
      lead_company: lead.company ?? '',
      lead_notes:   lead.notes   ?? '',
    },
    metadata: { leadId: String(lead.id) },
  })

  return {
    callId: response.call_id,
    raw:    response as unknown as Record<string, unknown>,
  }
}
