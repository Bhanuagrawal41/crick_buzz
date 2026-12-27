import { Ball } from '../models/Ball.js';
import { Prediction, type PredictionBucket } from '../models/Prediction.js';

export const PREDICTION_BUCKETS: readonly PredictionBucket[] = ['0-5', '6-10', '11+'] as const;

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actualRuns: number,
): number {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predicted);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) return 0;
  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}

export interface ScoreOverResult {
  completed: boolean;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  scoredCount: number;
}

export async function scoreCompletedOver(
  matchId: string,
  innings: number,
  over: number,
): Promise<ScoreOverResult> {
  const balls = await Ball.find({ matchId, innings, over })
    .select('totalRuns isLegal')
    .lean();

  const legalBalls = balls.filter((b) => b.isLegal).length;
  if (legalBalls < 6) {
    return {
      completed: false,
      actualRuns: null,
      actualBucket: null,
      scoredCount: 0,
    };
  }

  const actualRuns = balls.reduce((sum, b) => sum + b.totalRuns, 0);
  const actualBucket = getBucketForRuns(actualRuns);

  const unscoredPredictions = await Prediction.find({
    matchId,
    innings,
    over,
    scored: false,
  })
    .select('_id bucket')
    .lean();

  let scoredCount = 0;
  for (const pred of unscoredPredictions) {
    const points = calculatePredictionPoints(pred.bucket, actualRuns);
    // Conditional update on scored: false guarantees idempotency across concurrent calls / restarts
    const res = await Prediction.updateOne(
      { _id: pred._id, scored: false },
      {
        $set: {
          points,
          scored: true,
          actualRuns,
          actualBucket,
        },
      },
    );
    if (res.modifiedCount > 0) {
      scoredCount += 1;
    }
  }

  return {
    completed: true,
    actualRuns,
    actualBucket,
    scoredCount,
  };
}
