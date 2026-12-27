import type { BallEvent, ScoreboardState } from '../types/cricket';

/**
 * Merges incoming balls into the existing list, ignoring duplicates and
 * preserving strictly ascending `seq` order.
 */
export function mergeBalls(existing: BallEvent[], incoming: BallEvent[]): BallEvent[] {
  if (incoming.length === 0) return existing;

  const bySeq = new Map<number, BallEvent>();
  for (const b of existing) {
    bySeq.set(b.seq, b);
  }

  let changed = false;
  for (const b of incoming) {
    if (!bySeq.has(b.seq)) {
      bySeq.set(b.seq, b);
      changed = true;
    }
  }

  if (!changed) return existing;
  return Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
}

/**
 * Returns the highest sequence number in a ball list, or 0 if empty.
 */
export function getLastSeq(balls: BallEvent[]): number {
  if (balls.length === 0) return 0;
  return balls[balls.length - 1].seq;
}

/**
 * Prevents stale REST scoreboard responses from overwriting newer live WebSocket state.
 */
export function shouldAcceptScoreboard(
  current: ScoreboardState | null,
  candidate: ScoreboardState,
): boolean {
  if (!current) return true;
  const currentSeq = current.lastBall?.seq ?? 0;
  const candidateSeq = candidate.lastBall?.seq ?? 0;
  return candidateSeq >= currentSeq;
}

/**
 * Updates commentary for a specific ball sequence without duplicating or touching other deliveries.
 */
export function applyBallCommentary(
  balls: BallEvent[],
  seq: number,
  commentary: string,
): BallEvent[] {
  let updated = false;
  const next = balls.map((b) => {
    if (b.seq === seq) {
      updated = true;
      return { ...b, commentary };
    }
    return b;
  });
  return updated ? next : balls;
}
