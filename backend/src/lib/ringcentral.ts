import { SDK } from '@ringcentral/sdk'
import { config } from '../config'

export const rc = new SDK({
  server: config.RC_SERVER,
  clientId: config.RC_CLIENT_ID,
  clientSecret: config.RC_CLIENT_SECRET,
})

let isAuthenticated = false

export const authenticateRC = async () => {
  try {
    const platform = rc.platform()
    if (await platform.loggedIn()) {
      isAuthenticated = true
      return
    }

    await platform.login({
      jwt: config.RC_JWT_TOKEN
    })
    isAuthenticated = true
    console.log('✅ RingCentral Authenticated via JWT')
  } catch (err) {
    console.error('❌ RingCentral Auth Error:', err)
    throw err
  }
}

export const getRingCentralPlatform = async () => {
  if (!isAuthenticated) {
    await authenticateRC()
  }
  return rc.platform()
}

/**
 * @deprecated AMD detection is now handled via Retell webhooks (retell.routes.ts).
 * This subscription is kept as a rollback path during the transition to Retell.
 * Remove after telephony path is confirmed stable (Week 2).
 */
export const subscribeToAMD = async (onAmdResult: (sessionId: string, status: string, amdResult?: string) => void) => {
  const platform = await getRingCentralPlatform()
  
  // Note: For production, WebSocket extension is recommended over Long Polling
  // We use Long Polling here via the standard Subscription API
  const subscription = (rc as any).createSubscription()
  
  subscription.on(subscription.events.notification, (msg: any) => {
    const body = msg.body
    if (body && body.parties && body.parties.length > 0) {
      const party = body.parties[0]
      const sessionId = body.sessionId
      const callStatus = party.status?.code
      const amdResult = party.uiCallInfo?.amdResult // Depending on RC API exact field for AMD

      console.log(`[RC Event] Session: ${sessionId} | Status: ${callStatus} | AMD: ${amdResult || 'N/A'}`)
      
      onAmdResult(sessionId, callStatus, amdResult)
    }
  })

  try {
    await subscription.setEventFilters(['/restapi/v1.0/account/~/extension/~/telephony/sessions']).register()
    console.log('✅ RingCentral AMD Subscription Active')
    return subscription
  } catch (err) {
    console.error('❌ Failed to subscribe to RC events', err)
    throw err
  }
}

/**
 * Fetch the active extension (user) list from RingCentral.
 * Used by POST /api/agents/sync to upsert agents into the DB.
 * RC remains the authoritative source for extension/user data.
 */
export const getExtensionList = async (): Promise<Array<{ id: string; name: string; extensionNumber: string }>> => {
  const platform = await getRingCentralPlatform()
  const response = await platform.get(
    '/restapi/v1.0/account/~/extension',
    { params: { type: 'User', status: 'Enabled', perPage: 200 } },
  )
  const json = await response.json()
  return (json.records ?? []) as Array<{ id: string; name: string; extensionNumber: string }>
}
