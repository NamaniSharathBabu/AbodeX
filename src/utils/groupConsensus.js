/**
 * StayFinder Group-Trip Consensus & Expense Split Engine
 * Combines:
 *  - Social Welfare Aggregation: Utilitarian (Average), Nash Product, Least-Misery (Rawlsian)
 *  - Jain's Fairness Index: J = (Σ s_i)^2 / (k * Σ s_i^2)
 *  - Expense Split Calculator: Equal Split vs. Proportional by Nights Stayed
 */

import {
  calculateSuitabilityScore,
  computePriceBounds,
  DEFAULT_COMPARISON_WEIGHTS,
} from './stayfinderAlgorithms.js';

export function jainsFairnessIndex(scores = []) {
  const k = scores.length;
  if (k === 0) return 1;
  const sum = scores.reduce((a, b) => a + b, 0);
  const sumSq = scores.reduce((a, b) => a + b * b, 0);
  if (sumSq === 0) return 1;
  return Number(((sum * sum) / (k * sumSq)).toFixed(4));
}

export function computeGroupConsensus(properties = [], members = [], mode = 'nash', context = {}) {
  if (!properties.length || !members.length) return [];
  const priceBounds = computePriceBounds(properties, context.maxBudget || 1000);

  // Score each property per member
  const memberScoresByProp = new Map();
  const memberBestScore = new Map();

  for (const m of members) {
    memberBestScore.set(m.id, 0);
  }

  for (const prop of properties) {
    const scores = members.map((m) => {
      const ev = calculateSuitabilityScore(prop, {
        ...context,
        allProperties: properties,
        priceBounds,
        weights: m.weights || DEFAULT_COMPARISON_WEIGHTS,
        maxBudget: m.budget || context.maxBudget || 1000,
      });
      if (ev.score > memberBestScore.get(m.id)) {
        memberBestScore.set(m.id, ev.score);
      }
      return {
        memberId: m.id,
        name: m.name,
        score: ev.score,
        scorePercent: ev.scorePercent,
      };
    });
    memberScoresByProp.set(prop.id, scores);
  }

  const ranked = properties.map((prop) => {
    const perMember = memberScoresByProp.get(prop.id);
    const vals = perMember.map((x) => Math.max(0.01, x.score));
    const k = vals.length;

    const avg = vals.reduce((a, b) => a + b, 0) / k;
    const minVal = Math.min(...vals);
    const nash = Math.pow(vals.reduce((a, b) => a * b, 1), 1 / k);

    let groupScore = nash;
    if (mode === 'utilitarian') groupScore = avg;
    else if (mode === 'least_misery') groupScore = minVal;

    const regrets = perMember.map((x) => Math.max(0, memberBestScore.get(x.memberId) - x.score));
    const maxRegret = Math.max(...regrets);
    const fairness = jainsFairnessIndex(vals);

    return {
      ...prop,
      consensus: {
        mode,
        groupScore: Number(groupScore.toFixed(3)),
        groupScorePercent: Math.round(groupScore * 100),
        utilitarian: Number(avg.toFixed(3)),
        nash: Number(nash.toFixed(3)),
        leastMisery: Number(minVal.toFixed(3)),
        jainsFairness: fairness,
        maxRegret: Number(maxRegret.toFixed(3)),
        perMember,
      },
    };
  });

  return ranked.sort((a, b) => b.consensus.groupScore - a.consensus.groupScore);
}

export function calculateExpenseSplit({
  nightlyRate = 200,
  nights = 4,
  cleaningFee = 100,
  serviceFee = 60,
  taxRate = 0.12,
  participants = [],
  mode = 'equal', // 'equal' | 'by_nights'
}) {
  const safeNights = Math.max(1, Number(nights));
  const accommodationTotal = nightlyRate * safeNights;
  const subtotal = accommodationTotal + cleaningFee + serviceFee;
  const taxes = Math.round(subtotal * taxRate * 100) / 100;
  const grandTotal = Math.round((subtotal + taxes) * 100) / 100;

  const list = participants.length > 0 ? participants : [{ id: '1', name: 'Guest 1', nights: safeNights }];
  const totalPersonNights = list.reduce((sum, p) => sum + Math.max(1, Number(p.nights || safeNights)), 0);

  const shares = list.map((p) => {
    const pNights = Math.max(1, Number(p.nights || safeNights));
    const ratio = mode === 'by_nights' ? pNights / totalPersonNights : 1 / list.length;
    const share = Math.round(grandTotal * ratio * 100) / 100;
    return {
      id: p.id,
      name: p.name,
      nights: mode === 'by_nights' ? pNights : safeNights,
      ratioPct: Math.round(ratio * 1000) / 10,
      amount: share,
    };
  });

  return {
    mode,
    nightlyRate,
    nights: safeNights,
    accommodationTotal,
    cleaningFee,
    serviceFee,
    taxes,
    grandTotal,
    shares,
  };
}
