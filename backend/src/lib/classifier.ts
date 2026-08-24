import Groq from 'groq-sdk'
import { config } from '../config'
import { StatusRule, RuleAction, LeadStatus } from '@prisma/client'

const groq = new Groq({
  apiKey: config.GROQ_API_KEY,
})

export interface ClassificationResult {
  statusKey: LeadStatus
  action: RuleAction
  extractedCallbackTime: string | null // ISO8601 string
  confidence: number // 0.0 to 1.0
}

export async function classifyCall(
  transcript: string,
  rules: StatusRule[],
): Promise<ClassificationResult> {
  const systemPrompt = `You are an AI call classifier for an outbound dialer.
Your job is to analyze the following call transcript and assign exactly one of the provided status outcomes based on the user's defined rules.

Here are the active status rules (in JSON):
${JSON.stringify(rules.map((r) => ({
    statusKey: r.statusKey,
    label: r.label,
    keywords: r.keywords,
    action: r.action,
  })), null, 2)}

Instructions:
1. Match the transcript intent to the closest rule above. Pay special attention to the 'keywords' array as strong hints.
2. If the user explicitly asks for a callback at a specific time, extract it into 'extractedCallbackTime' as an ISO8601 datetime string. If no time is specified, return null.
3. Output STRICTLY valid JSON matching this schema, and nothing else. No markdown blocks, no conversational text.

Schema:
{
  "statusKey": "STRING_MATCHING_A_RULE_STATUSKEY",
  "action": "STRING_MATCHING_THE_RULE_ACTION",
  "extractedCallbackTime": "YYYY-MM-DDTHH:MM:SSZ" | null,
  "confidence": 0.95
}`

  const userPrompt = `Transcript:\n\n${transcript || '(empty transcript)'}\n\nClassify this call.`

  try {
    const completion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      model: config.CLASSIFIER_MODEL,
      temperature: 0.1,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No content returned from Groq')
    }

    const parsed = JSON.parse(content) as ClassificationResult

    // Basic validation
    if (!parsed.statusKey || !parsed.action) {
      throw new Error('Missing required fields in LLM response')
    }

    return parsed
  } catch (error) {
    console.error('Classification error:', error)
    // Fallback to a safe default if the LLM fails completely
    return {
      statusKey: 'PENDING' as LeadStatus,
      action: 'NONE' as RuleAction,
      extractedCallbackTime: null,
      confidence: 0,
    }
  }
}
