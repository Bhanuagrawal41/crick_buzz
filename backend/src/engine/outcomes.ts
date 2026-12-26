export interface DeliveryOutcome {
  runs: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  isLegal: boolean;
  description: string;
}

interface WeightedOutcome {
  weight: number;
  create: (batter: string, bowler: string) => DeliveryOutcome;
}

const WEIGHTED_OUTCOMES: WeightedOutcome[] = [
  {
    weight: 30,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 0,
      totalRuns: 0,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, dot ball, defended solidly.`,
    }),
  },
  {
    weight: 28,
    create: (batter, bowler) => ({
      runs: 1,
      extras: 0,
      totalRuns: 1,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, pushed into the gap for 1 run.`,
    }),
  },
  {
    weight: 11,
    create: (batter, bowler) => ({
      runs: 2,
      extras: 0,
      totalRuns: 2,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, driven through cover for 2 runs.`,
    }),
  },
  {
    weight: 3,
    create: (batter, bowler) => ({
      runs: 3,
      extras: 0,
      totalRuns: 3,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, timed well, they come back for 3 runs.`,
    }),
  },
  {
    weight: 10,
    create: (batter, bowler) => ({
      runs: 4,
      extras: 0,
      totalRuns: 4,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, FOUR! Cracked away to the boundary.`,
    }),
  },
  {
    weight: 5,
    create: (batter, bowler) => ({
      runs: 6,
      extras: 0,
      totalRuns: 6,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, SIX! Launched cleanly over long-on.`,
    }),
  },
  {
    weight: 5,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 0,
      totalRuns: 0,
      isWicket: true,
      isLegal: true,
      description: `${bowler} to ${batter}, OUT! Clean strike and the batter has to walk.`,
    }),
  },
  {
    weight: 3,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 1,
      totalRuns: 1,
      isWicket: false,
      isLegal: false,
      description: `${bowler} to ${batter}, wide down the leg side, 1 extra.`,
    }),
  },
  {
    weight: 2,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 1,
      totalRuns: 1,
      isWicket: false,
      isLegal: false,
      description: `${bowler} to ${batter}, NO BALL! Overstepped the crease.`,
    }),
  },
  {
    weight: 2,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 1,
      totalRuns: 1,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, 1 leg-bye off the pads.`,
    }),
  },
  {
    weight: 1,
    create: (batter, bowler) => ({
      runs: 0,
      extras: 1,
      totalRuns: 1,
      isWicket: false,
      isLegal: true,
      description: `${bowler} to ${batter}, 1 bye through to the keeper.`,
    }),
  },
];

const TOTAL_WEIGHT = WEIGHTED_OUTCOMES.reduce((sum, o) => sum + o.weight, 0);

export function generateRealisticOutcome(
  batter: string,
  bowler: string,
  rng: () => number = Math.random,
): DeliveryOutcome {
  let target = rng() * TOTAL_WEIGHT;
  for (const item of WEIGHTED_OUTCOMES) {
    target -= item.weight;
    if (target <= 0) {
      return item.create(batter, bowler);
    }
  }
  return WEIGHTED_OUTCOMES[0].create(batter, bowler);
}
