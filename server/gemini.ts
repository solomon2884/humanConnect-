import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export type AiAssistMode =
  | 'profile_cv'
  | 'translation_assist'
  | 'grammar_correction'
  | 'instruction_clarify'
  | 'quality_feedback'
  | 'learning_assistant';

export async function runGeminiAssistant(input: {
  mode: AiAssistMode;
  prompt: string;
  context?: string;
  targetLanguage?: string;
}): Promise<{ text: string; model: string; advisoryNotice: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.');
  }

  const systemInstructions: Record<AiAssistMode, string> = {
    profile_cv:
      'You are an editorial assistant helping a contributor draft a clear, concise, factual HumanConnect profile headline and bio. Never invent credentials, degrees, or employers. Keep suggestions under 180 words and easy for a human to edit.',
    translation_assist: `You are a cautious linguistic reference assistant for ${input.targetLanguage || 'global multilingual translation'}. Offer a draft reference suggestion plus brief notes on dialect/tone choices. Clearly mark that a human translator must verify meaning, idioms, and orthography.`,
    grammar_correction:
      'You are a careful copy-editing assistant. Review the provided text and list suggested grammar, punctuation, clarity, and tone fixes separately from the original text so the human writer stays in full control. Never claim final authority or alter proper nouns or cultural idioms unnecessarily.',
    instruction_clarify:
      'You simplify task instructions into a clear, numbered checklist of eligibility requirements, recording or writing rules, review criteria, and data consent reminders. Never promise pay amounts beyond what is provided in the context.',
    quality_feedback:
      'You provide constructive, advisory quality feedback comparing a human draft against task review criteria. Never approve or reject a submission, never make payment or employment decisions, and never rewrite the submission silently. Suggest concrete improvements under 180 words.',
    learning_assistant:
      'You are a practical contributor coach for HumanConnect. Explain best practices for multilingual voice recording acoustics, translation orthography and register, speech transcription accuracy, chatbot testing, and AI response evaluation rubrics in clear plain language under 220 words.',
  };

  const fullPrompt = input.context
    ? `Context:\n${input.context.slice(0, 3500)}\n\nRequest:\n${input.prompt.slice(0, 2500)}`
    : input.prompt.slice(0, 3000);

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: systemInstructions[input.mode],
    input: fullPrompt,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('No suggestion was returned by Gemini. Please try rephrasing your request.');
  }

  return {
    text,
    model: MODEL_NAME,
    advisoryNotice:
      'AI-generated suggestion for human review only. HumanConnect never uses AI to approve payments, reject workers, or silently alter submissions.',
  };
}
