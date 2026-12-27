import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { sendChatMessage } from '../services/chatService';
import type { ChatMessage, WsConnectionStatus } from '../types/cricket';
import { ErrorState } from './ErrorState';
import { LiveIndicator } from './LiveIndicator';
import { LoadingState } from './LoadingState';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  wsStatus: WsConnectionStatus;
  onLoadMore: () => void;
  onRetry: () => void;
  onMessageSent: (message: ChatMessage) => void;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatPanel({
  matchId,
  messages,
  loading,
  error,
  hasMore,
  loadingMore,
  wsStatus,
  onLoadMore,
  onRetry,
  onMessageSent,
}: ChatPanelProps) {
  const { isAuthenticated } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const forceScrollRef = useRef(false);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 64;
  }

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (forceScrollRef.current || isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      forceScrollRef.current = false;
    }
  }, [messages.length]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAuthenticated || sending) return;

    const trimmed = text.trim();
    if (!trimmed) {
      setSubmitError('Please enter a message before sending.');
      return;
    }
    if (trimmed.length > 500) {
      setSubmitError('Message cannot exceed 500 characters.');
      return;
    }

    setSubmitError(null);
    setSending(true);
    try {
      const saved = await sendChatMessage(matchId, trimmed);
      forceScrollRef.current = true;
      onMessageSent(saved);
      setText('');
    } catch (err) {
      setSubmitError(extractApiError(err, 'Unable to send message'));
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live fan chat"
      className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Fan Chat
          </h2>
        </div>
        <LiveIndicator status={wsStatus} compact />
      </div>

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="mt-3 h-72 overflow-y-auto pr-1 space-y-2.5"
      >
        {loading && <LoadingState message="Loading chat..." />}

        {!loading && error && (
          <ErrorState title="Chat unavailable" message={error} onRetry={onRetry} />
        )}

        {!loading && !error && hasMore && (
          <div className="text-center pb-1">
            <button
              type="button"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loadingMore ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}

        {!loading && !error && messages.length === 0 && (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-400">
            No messages yet. Start the conversation!
          </div>
        )}

        {!loading &&
          !error &&
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-sm"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-400">{msg.user.name}</span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {formatTime(msg.createdAt)}
                </span>
              </div>
              <p className="mt-1 break-words text-slate-200">{msg.text}</p>
            </div>
          ))}
      </div>

      <div className="mt-3 border-t border-slate-800 pt-3">
        {!isAuthenticated ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs text-slate-300">
            <span>Sign in to join the live fan chat.</span>
            <Link
              to="/login"
              className="shrink-0 rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2" noValidate>
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
              >
                {submitError}
              </div>
            )}

            <div className="flex gap-2">
              <label htmlFor="chat-input" className="sr-only">
                Chat message
              </label>
              <input
                id="chat-input"
                type="text"
                maxLength={500}
                value={text}
                disabled={sending}
                onChange={(e) => setText(e.target.value)}
                placeholder="Cheer for your team..."
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending}
                aria-label="Send chat message"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="sr-only sm:not-sr-only">Send</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
