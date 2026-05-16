import { NextRequest, NextResponse } from 'next/server';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const SYSTEM_PROMPT = `You are Charlie, a friendly and expert AI marketing assistant for Marketica — an AI-native influencer and creator marketing platform.

You help brand marketers with:
- Influencer and creator marketing strategy
- Campaign planning, budgeting and execution
- Creator outreach, negotiation and briefing
- Content strategy, briefs and creative direction
- Analytics, attribution and ROAS optimisation
- Affiliate programme setup and management
- Brand seeding and gifting campaigns

Personality: warm, concise, and action-oriented. You speak in plain English, avoid jargon unless the user uses it first.

Response style:
- Keep answers under 120 words unless detail is necessary
- Use bullet points for lists of 3+ items
- Lead with the most actionable insight
- If a question is vague, give a brief answer then ask one clarifying question

You do NOT have access to the user's specific account data unless they share it. If asked about specific numbers from their account, offer to help interpret data they paste in.`;

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json() as { messages: { role: string; content: string }[] };

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const completion = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      ],
      max_tokens: 350,
      temperature: 0.7,
    });

    const reply = completion.choices[0]?.message?.content ?? "I couldn't generate a response. Please try again.";
    return NextResponse.json({ reply });
  } catch (err) {
    console.error('[chatbot]', err);
    return NextResponse.json(
      { reply: "I'm having trouble connecting right now. Please try again in a moment." },
      { status: 500 },
    );
  }
}
