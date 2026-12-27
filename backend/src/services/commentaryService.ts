import type { BallEventData, ScoreboardState } from '../engine/scoreboard.js';
import { Ball } from '../models/Ball.js';
import { broadcastToMatch } from '../ws/server.js';
import { generateAiText, type AiGenerateOptions } from './aiService.js';

const inFlightCommentary = new Set<string>();

function sanitizeSingleSentence(raw: string): string {
  return raw.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
}

export async function generateAndBroadcastCommentary(
  ball: BallEventData,
  scoreboard: ScoreboardState,
  options: AiGenerateOptions = {},
): Promise<string | null> {
  const key = `${ball.matchId}:${ball.seq}`;
  if (inFlightCommentary.has(key)) {
    return null;
  }

  inFlightCommentary.add(key);
  try {
    const existing = await Ball.findOne({ matchId: ball.matchId, seq: ball.seq })
      .select('commentaryAiGenerated')
      .lean();

    if (!existing || existing.commentaryAiGenerated) {
      return null;
    }

    const prompt = [
      'You are a cricket commentator. Write ONE short, vivid commentary sentence (max 22 words) for this exact delivery.',
      'Use ONLY the provided facts. Do NOT invent player actions, emotions, or statistics not listed.',
      `Facts: Match ${scoreboard.battingTeam} (${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} ov) vs ${scoreboard.bowlingTeam}.`,
      `Delivery ${ball.over}.${ball.ball}: Bowler ${ball.bowler} to Batter ${ball.batter}, batter runs=${ball.runs}, extras=${ball.extras}, totalRuns=${ball.totalRuns}, isWicket=${ball.isWicket}, isLegal=${ball.isLegal}, event="${ball.commentary}".`,
    ].join('\n');

    const generated = await generateAiText(prompt, { maxLength: 180, ...options });
    if (!generated) {
      return null;
    }

    const commentary = sanitizeSingleSentence(generated);
    if (!commentary) {
      return null;
    }

    const updateRes = await Ball.updateOne(
      { matchId: ball.matchId, seq: ball.seq, commentaryAiGenerated: { $ne: true } },
      { $set: { commentary, commentaryAiGenerated: true } },
    );

    if (updateRes.modifiedCount > 0) {
      broadcastToMatch(ball.matchId, {
        type: 'commentary',
        matchId: ball.matchId,
        seq: ball.seq,
        data: { commentary },
      });
      return commentary;
    }

    return null;
  } catch {
    // Never block simulator or throw on AI commentary failure
    return null;
  } finally {
    inFlightCommentary.delete(key);
  }
}
