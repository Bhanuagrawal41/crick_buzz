import { CheckCircle2, Clock, Lock, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { submitPrediction } from '../services/predictionService';
import type {
  BallEvent,
  PredictionBucket,
  PredictionRecord,
  ScoreboardState,
} from '../types/cricket';

const BUCKETS: { value: PredictionBucket; label: string; hint: string }[] = [
  { value: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { value: '6-10', label: '6–10 runs', hint: 'Steady scoring' },
  { value: '11+', label: '11+ runs', hint: 'Big over' },
];

interface PredictionPanelProps {
  matchId: string;
  scoreboard: ScoreboardState;
  balls: BallEvent[];
  predictions: PredictionRecord[];
  onPredictionSubmitted: (prediction: PredictionRecord) => void;
}

export function PredictionPanel({
  matchId,
  scoreboard,
  balls,
  predictions,
  onPredictionSubmitted,
}: PredictionPanelProps) {
  const { isAuthenticated } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isMatchCompleted = scoreboard.status === 'completed';

  const currentOverStarted = balls.some(
    (b) => b.innings === scoreboard.currentInnings && b.over === scoreboard.currentOver,
  );

  // Target the next unstarted over in the current innings
  const targetInnings = scoreboard.currentInnings;
  const targetOver = currentOverStarted ? scoreboard.currentOver + 1 : scoreboard.currentOver;

  const isOverOutOfBounds = targetOver > 20;
  const isTargetLocked =
    isMatchCompleted ||
    isOverOutOfBounds ||
    balls.some((b) => b.innings === targetInnings && b.over === targetOver);

  const existingForTarget = predictions.find(
    (p) => p.innings === targetInnings && p.over === targetOver,
  );

  const legalBallsInCurrentOver = scoreboard.legalBalls % 6;
  const ballsRemainingToLock = currentOverStarted ? 6 - legalBallsInCurrentOver : 0;

  async function handleSubmit() {
    if (!selectedBucket || submitting || isTargetLocked || existingForTarget) return;

    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const created = await submitPrediction(matchId, {
        innings: targetInnings,
        over: targetOver,
        bucket: selectedBucket,
      });
      onPredictionSubmitted(created);
      setSelectedBucket(null);
      setSuccessMessage(`Prediction locked in: ${created.bucket} for Over ${created.over}.`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to submit prediction'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="predictions"
      aria-label="Over predictions"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Predict Next Over
          </h2>
        </div>

        {!isMatchCompleted && !isOverOutOfBounds && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs font-medium text-slate-300">
            {isTargetLocked ? (
              <>
                <Lock className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span>Locked</span>
              </>
            ) : (
              <>
                <Clock className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>
                  Inn {targetInnings} &bull; Over {targetOver}
                  {currentOverStarted && ballsRemainingToLock > 0
                    ? ` (${ballsRemainingToLock} balls until start)`
                    : ' (Open)'}
                </span>
              </>
            )}
          </span>
        )}
      </div>

      {isMatchCompleted ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-sm text-slate-300">
          Match completed. Final prediction results are shown below.
        </div>
      ) : !isAuthenticated ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300">
          <p>Sign in to predict runs for Innings {targetInnings}, Over {targetOver} and earn leaderboard points.</p>
          <div className="mt-3 flex gap-2.5">
            <Link
              to="/login"
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-900"
            >
              Create account
            </Link>
          </div>
        </div>
      ) : existingForTarget ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>
              Submitted for Innings {existingForTarget.innings}, Over {existingForTarget.over}:{' '}
              <span className="font-mono">{existingForTarget.bucket}</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-300/80">
            Points will be awarded automatically once Over {existingForTarget.over} completes.
          </p>
        </div>
      ) : isTargetLocked ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-200">
          Predictions for this over are locked.
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">
            Predict total runs in <strong className="text-slate-200">Innings {targetInnings}, Over {targetOver}</strong>.
            Exact match: <strong className="text-emerald-400">+10 pts</strong> &bull; Adjacent:{' '}
            <strong className="text-sky-400">+3 pts</strong>
          </p>

          <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Run buckets">
            {BUCKETS.map((b) => {
              const selected = selectedBucket === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  onClick={() => setSelectedBucket(b.value)}
                  className={`rounded-lg border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                    selected
                      ? 'border-emerald-500 bg-emerald-500/15 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  <p className="text-sm font-bold">{b.label}</p>
                  <p className="text-[11px] text-slate-400">{b.hint}</p>
                </button>
              );
            })}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200"
            >
              {successMessage}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedBucket || submitting}
            onClick={handleSubmit}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : `Lock Prediction for Over ${targetOver}`}
          </button>
        </div>
      )}

      {predictions.length > 0 && (
        <div className="border-t border-slate-800 pt-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your Predictions
          </h3>
          <ul className="mt-2 space-y-2">
            {[...predictions].reverse().slice(0, 6).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <span className="text-slate-300">
                  Inn {p.innings}, Ov {p.over}: <strong className="text-white">{p.bucket}</strong>
                </span>
                {p.scored ? (
                  <span className="flex items-center gap-2">
                    <span className="text-slate-400">
                      Actual: {p.actualRuns} ({p.actualBucket})
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-bold tabular-nums ${
                        p.points === 10
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : p.points === 3
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      +{p.points} pts
                    </span>
                  </span>
                ) : (
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-400">Pending</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
