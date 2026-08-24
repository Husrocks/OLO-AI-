import { config } from './config'
import { getRingCentralPlatform } from './lib/ringcentral'

async function testDial() {
  console.log('🔄 Initializing RingCentral Test Dial...')
  try {
    const platform = await getRingCentralPlatform()
    
    console.log(`📞 Making a test call from: ${config.RC_OUTGOING_NUMBER}`)
    console.log(`ℹ️ NOTE: For safety, this test dials its own outgoing number. Update 'to' in code to test a real destination.`)
    
    const response = await platform.post('/restapi/v1.0/account/~/extension/~/ring-out', {
      from: { phoneNumber: config.RC_OUTGOING_NUMBER },
      to: { phoneNumber: config.RC_OUTGOING_NUMBER }, 
      playPrompt: true
    })
    
    const data = await response.json()
    console.log('✅ RingOut Initiated Successfully!')
    console.log('Session ID:', data.id)
    console.log('Call Status:', data.status?.callStatus)
    
    console.log('⏳ Waiting 5 seconds before hanging up...')
    await new Promise(resolve => setTimeout(resolve, 5000))
    
    console.log('🛑 Hanging up call...')
    await platform.delete(`/restapi/v1.0/account/~/extension/~/ring-out/${data.id}`)
    
    console.log('✅ Hangup Successful!')
    process.exit(0)
  } catch (err: any) {
    console.error('❌ Test Dial Failed:', err.message)
    if (err.response) {
      const res = await err.response.text()
      console.error('API Response:', res)
    }
    process.exit(1)
  }
}

testDial()
