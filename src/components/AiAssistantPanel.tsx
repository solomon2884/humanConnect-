import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

export type AiMode =
  | 'profile_cv'
  | 'translation_assist'
  | 'grammar_correction'
  | 'instruction_clarify'
  | 'quality_feedback'
  | 'learning_assistant';

interface AiAssistantPanelProps {
  open: boolean;
  onClose: () => void;
  defaultMode: AiMode;
  context?: string;
  targetLanguage?: string;
  geminiConfigured: boolean;
  onInsertSuggestion?: (text: string) => void;
}

const MODE_LABELS: Record<AiMode, { title: string; short: string; placeholder: string }> = {
  profile_cv: {
    title: 'Profile & Bio Assistant',
    short: 'Profile Bio',
    placeholder: 'List your languages, recording setup, and experience so I can draft a factual bio for your review.',
  },
  translation_assist: {
    title: 'Translation Reference Assistant',
    short: 'Translation',
    placeholder: 'Paste the sentence or phrase you want a linguistic reference suggestion for.',
  },
  grammar_correction: {
    title: 'Grammar & Clarity Check',
    short: 'Grammar Check',
    placeholder: 'Paste English or localized draft text to receive suggested grammar, punctuation, and clarity edits.',
  },
  instruction_clarify: {
    title: 'Instruction Clarifier',
    short: 'Instructions',
    placeholder: 'Ask a question about eligibility, review criteria, or recording expectations.',
  },
  quality_feedback: {
    title: 'Advisory Quality Check',
    short: 'Quality Check',
    placeholder: 'Paste draft text to receive non-binding feedback against task review criteria.',
  },
  learning_assistant: {
    title: 'Worker Learning Assistant',
    short: 'Learning Coach',
    placeholder: 'Ask how to improve audio clarity, multilingual translation accuracy, transcription, or AI evaluation.',
  },
};

export function AiAssistantPanel({
  open,
  onClose,
  defaultMode,
  context,
  targetLanguage,
  geminiConfigured,
  onInsertSuggestion,
}: AiAssistantPanelProps) {
  const [mode, setMode] = useState<AiMode>(defaultMode);
  const [prompt, setPrompt] = useState('');
  const [includesVoiceData, setIncludesVoiceData] = useState(false);
  const [explicitVoiceAiConsent, setExplicitVoiceAiConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; advisoryNotice: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (prompt.trim().length < 4) {
      setError('Enter a short request before asking the assistant.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<{ text: string; advisoryNotice: string; model: string }>('/api/ai/assist', {
        method: 'POST',
        body: {
          mode,
          prompt: prompt.trim(),
          context,
          targetLanguage,
          includesVoiceData,
          explicitVoiceAiConsent,
        },
      });
      setResult({ text: data.text, advisoryNotice: data.advisoryNotice });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Gemini assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Optional AI Assistant</h2>
            <p className="text-xs text-slate-500 mt-1">
              Human-reviewed suggestions only. AI never approves payments, rejects work, or edits submissions automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="h-9 w-9 flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!geminiConfigured && (
          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-3">
            Server-side Gemini API key is not configured yet in this environment. You can still test the consent controls, and once GEMINI_API_KEY is attached in Settings &gt; Secrets, live suggestions will respond here.
          </div>
        )}

        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
          {(Object.keys(MODE_LABELS) as AiMode[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === key ? 'bg-white text-violet-900 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {MODE_LABELS[key].short}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {MODE_LABELS[mode].title}
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder={MODE_LABELS[mode].placeholder}
              className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>

          <div className="space-y-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includesVoiceData}
                onChange={(e) => {
                  setIncludesVoiceData(e.target.checked);
                  if (!e.target.checked) setExplicitVoiceAiConsent(false);
                }}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>My prompt includes speech transcript or private voice recording details.</span>
            </label>
            {includesVoiceData && (
              <label className="flex items-start gap-2 cursor-pointer text-slate-900 font-medium pl-5">
                <input
                  type="checkbox"
                  checked={explicitVoiceAiConsent}
                  onChange={(e) => setExplicitVoiceAiConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>I give explicit consent to send this text strictly to generate an advisory suggestion (never stored for training).</span>
              </label>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading || (includesVoiceData && !explicitVoiceAiConsent)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-violet-700 rounded-md hover:bg-violet-800 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate Suggestion
            </button>
          </div>
        </form>

        {result && (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-xs text-violet-800 font-semibold">
              <span>AI-Generated Suggestion (Human Review Required)</span>
              {onInsertSuggestion && (
                <button
                  type="button"
                  onClick={() => {
                    onInsertSuggestion(result.text);
                    onClose();
                  }}
                  className="underline hover:text-violet-950"
                >
                  Insert into editor
                </button>
              )}
            </div>
            <div className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-3.5 whitespace-pre-wrap leading-relaxed">
              {result.text}
            </div>
            <p className="text-xs text-slate-500">{result.advisoryNotice}</p>
          </div>
        )}
      </div>
    </div>
  );
}
