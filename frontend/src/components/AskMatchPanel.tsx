import { Bot, Loader2, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { askMatchQuestion } from '../services/askService';
import type { AskMatchResponse } from '../types/cricket';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who scored the most runs?',
  'How many boundaries have been hit?',
  'Summarize the match so far.',
];

interface AskMatchPanelProps {
  matchId: string;
}

export function AskMatchPanel({ matchId }: AskMatchPanelProps) {
  const { isAuthenticated } = useAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskMatchResponse | null>(null);

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter a question.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await askMatchQuestion(matchId, trimmed);
      setResult(res);
    } catch (err) {
      setError(extractApiError(err, 'Unable to answer question right now.'));
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAuthenticated || loading) return;
    void submitQuestion(question);
  }

  return (
    <section
      aria-label="Ask the Match AI Assistant"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center gap-2">
        <Bot className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
          Ask the Match
        </h2>
      </div>

      {!isAuthenticated ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs text-slate-300">
          <span>Sign in to ask questions grounded in live match stats.</span>
          <Link
            to="/login"
            className="shrink-0 rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
          >
            Sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => {
                  setQuestion(q);
                  void submitQuestion(q);
                }}
                className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2" noValidate>
            <label htmlFor="ask-match-input" className="sr-only">
              Ask a question about the match
            </label>
            <input
              id="ask-match-input"
              type="text"
              maxLength={300}
              value={question}
              disabled={loading}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about score, run rate, wickets, top scorer..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Ask match assistant"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="sr-only sm:not-sr-only">Ask</span>
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-lg border border-emerald-500/30 bg-slate-950/80 p-3.5 space-y-2">
              <p className="text-sm text-slate-100">{result.answer}</p>
              {result.sources.length > 0 && (
                <ul className="flex flex-wrap gap-1.5 pt-1">
                  {result.sources.map((src) => (
                    <li
                      key={src}
                      className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-400"
                    >
                      {src}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
