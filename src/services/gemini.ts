import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function createAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface SmartMatchInput {
  bloodGroup: string;
  component: string;
  city: string;
  radiusKm: number;
  matchedDonorCount: number;
  verifiedDonorCount: number;
  closestDonorKm: number | null;
  matchingBankCount: number;
  totalAvailableUnits: number;
  emergencyLevel?: string;
}

export interface SmartMatchSummary {
  headline: string;
  summary: string;
  nextSteps: string[];
  clinicalDisclaimer: string;
  aiPowered: boolean;
}

export async function generateSmartMatchAdvice(
  input: SmartMatchInput
): Promise<SmartMatchSummary> {
  const fallbackHeadline =
    input.matchedDonorCount > 0
      ? `${input.verifiedDonorCount} verified potential donor match${input.verifiedDonorCount === 1 ? '' : 'es'} found within ${input.radiusKm} km.`
      : `No available donors within ${input.radiusKm} km — ${input.matchingBankCount} participating blood bank${input.matchingBankCount === 1 ? '' : 's'} identified.`;

  const fallbackSteps: string[] = [];
  if (input.matchedDonorCount > 0) {
    fallbackSteps.push(
      `Alert top ${Math.min(input.matchedDonorCount, 5)} compatible donors who meet the 90-day donation interval.`
    );
  } else {
    fallbackSteps.push(`Expand the search radius beyond ${input.radiusKm} km to reach nearby cities.`);
  }
  if (input.matchingBankCount > 0) {
    fallbackSteps.push(
      `Contact ${input.matchingBankCount} stocked blood bank(s) holding ${input.totalAvailableUnits} compatible unit(s) of ${input.component}.`
    );
  } else {
    fallbackSteps.push('Escalate immediately to regional blood bank staff and hospital transfusion desk.');
  }
  fallbackSteps.push(
    'Confirm final donor medical eligibility and cross-matching with qualified blood bank personnel.'
  );

  const clinicalDisclaimer =
    'Advisory matching only. Final donor medical eligibility, infectious screening, and blood cross-matching MUST be performed by qualified medical personnel.';

  const ai = createAiClient();
  if (!ai) {
    return {
      headline: fallbackHeadline,
      summary:
        input.matchedDonorCount > 0
          ? `Found ${input.matchedDonorCount} compatible donor(s) (${input.verifiedDonorCount} verified) and ${input.totalAvailableUnits} unit(s) across ${input.matchingBankCount} blood bank(s) for ${input.bloodGroup} ${input.component} near ${input.city}.`
          : `Zero active donors matched within ${input.radiusKm} km in ${input.city}. Immediate blood bank escalation or radius expansion is recommended.`,
      nextSteps: fallbackSteps,
      clinicalDisclaimer,
      aiPowered: false,
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Summarize this blood availability match context into concise operational guidance:
Blood Group Needed: ${input.bloodGroup}
Component: ${input.component}
City: ${input.city}
Search Radius: ${input.radiusKm} km
Matched Available Donors: ${input.matchedDonorCount} (Verified: ${input.verifiedDonorCount})
Closest Donor Distance: ${input.closestDonorKm !== null ? `${input.closestDonorKm} km` : 'N/A'}
Stocked Blood Banks: ${input.matchingBankCount} (Total Compatible Units: ${input.totalAvailableUnits})
Urgency: ${input.emergencyLevel ?? 'Standard Search'}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are the LifeLink clinical logistics matching coordinator. Produce clear, calm, factual coordination guidance. Never diagnose conditions or declare final medical eligibility—state that qualified medical staff must verify cross-matching and eligibility.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description:
                'One-sentence factual match summary like "5 verified potential donor matches found within 10 km."',
            },
            summary: {
              type: Type.STRING,
              description: 'Two concise sentences summarizing donor and blood bank options.',
            },
            nextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Up to 3 concrete operational next steps.',
            },
          },
          required: ['headline', 'summary', 'nextSteps'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      headline: parsed.headline || fallbackHeadline,
      summary: parsed.summary || '',
      nextSteps: Array.isArray(parsed.nextSteps) && parsed.nextSteps.length ? parsed.nextSteps : fallbackSteps,
      clinicalDisclaimer,
      aiPowered: true,
    };
  } catch (err) {
    console.error('Gemini smart match summary error:', err);
    return {
      headline: fallbackHeadline,
      summary: `Found ${input.matchedDonorCount} compatible donor(s) and ${input.totalAvailableUnits} unit(s) across ${input.matchingBankCount} blood bank(s) for ${input.bloodGroup} ${input.component}.`,
      nextSteps: fallbackSteps,
      clinicalDisclaimer,
      aiPowered: false,
    };
  }
}

export async function askLifeLinkAssistant(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; message: string }>;
  liveContextSummary: string;
  language?: string;
}): Promise<{ reply: string; aiPowered: boolean }> {
  const ai = createAiClient();
  if (!ai) {
    throw new Error(
      'LifeLink AI Assistant requires a configured GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const languageLabel =
    params.language === 'kn' ? 'Kannada' : params.language === 'hi' ? 'Hindi' : 'English';

  const conversationLines = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.message}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${conversationLines ? `Recent Conversation:\n${conversationLines}\n\n` : ''}Live Platform Context (non-PII operational snapshot):\n${params.liveContextSummary}\n\nUser Question: ${params.message}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction: `You are LifeLink Assistant, a helpful, concise healthcare blood-coordination assistant.
Respond in ${languageLabel}.
Capabilities:
- Help users search available blood groups & components using the live snapshot provided.
- Explain how to submit an Emergency SOS request and track its 7-stage status.
- Help locate nearby blood banks and upcoming donation camps.
- Share general blood donation preparation and standard eligibility guidelines (e.g., hydration, rest, standard 90-day whole blood interval).
STRICT SAFETY BOUNDARIES:
- NEVER diagnose any disease or medical condition.
- NEVER prescribe medications or medical treatments.
- NEVER provide a final medical eligibility decision or guarantee transfusion safety—always clarify that qualified blood bank or hospital medical personnel perform final screening and cross-matching.`,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Assistant returned an empty response. Please try again.');
  }

  return { reply: text, aiPowered: true };
}
