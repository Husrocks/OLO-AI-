import { getRingCentralPlatform } from './ringcentral'

export interface SyncLeadPayload {
  name?: string | null
  phoneNumber: string
  company?: string | null
}

/**
 * Creates or updates a personal contact in the RingCentral address book for the
 * dialer's own extension, so Caller ID shows the lead name on future manual calls.
 * 
 * NOTE: This uses the personal Address Book API, NOT the company directory (which is read-only).
 * It is best-effort and non-blocking.
 */
export async function syncContact(lead: SyncLeadPayload): Promise<void> {
  if (!lead.name) return // Nothing meaningful to sync if we don't have a name

  try {
    const platform = await getRingCentralPlatform()

    // 1. Search for existing contact by phone number
    const searchResponse = await platform.get('/restapi/v1.0/account/~/extension/~/address-book/contact', {
      params: { phoneNumber: lead.phoneNumber }
    })
    
    const searchResult = await searchResponse.json()
    const existing = searchResult.records && searchResult.records.length > 0 ? searchResult.records[0] : null

    // 2. Prepare payload
    // RingCentral Address Book API splits names, we'll just put the whole name in firstName for simplicity
    // if we don't want to parse it.
    const [firstName, ...rest] = lead.name.split(' ')
    const lastName = rest.join(' ')

    const payload = {
      firstName: firstName || 'Unknown',
      lastName: lastName || '',
      company: lead.company || '',
      businessPhone: lead.phoneNumber,
    }

    // 3. Create or update
    if (existing) {
      await platform.put(`/restapi/v1.0/account/~/extension/~/address-book/contact/${existing.id}`, payload)
      // console.log(`[RC Contact Sync] Updated contact ${existing.id} for ${lead.phoneNumber}`)
    } else {
      await platform.post('/restapi/v1.0/account/~/extension/~/address-book/contact', payload)
      // console.log(`[RC Contact Sync] Created new contact for ${lead.phoneNumber}`)
    }
  } catch (error: any) {
    // Best effort: Log and swallow the error so it doesn't block classification/webhook processing
    console.error(`[RC Contact Sync] Failed to sync contact for ${lead.phoneNumber}:`, error.message)
  }
}
