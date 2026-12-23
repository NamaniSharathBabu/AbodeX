/**
 * StayFinder Dynamic & Smart Pricing Engine (Host-Side)
 * Computes recommended nightly rates from:
 *  1. Local seasonality (month index multiplier)
 *  2. Weekend / holiday surge
 *  3. Inverse-distance weighted nearby competitor average (Haversine)
 *  4. Booking lead-time sensitivity
 *  5. 30-day rolling occupancy density
 * Also provides an elastic demand simulator (Expected Occupancy vs. Monthly Revenue).
 */

import { calculateHaversineDistanceKm } from './stayfinderAlgorithms.js';

const SEASONAL_CURVE = [
  0.92, // Jan
  0.90, // Feb
  0.96, // Mar
  1.02, // Apr
  1.08, // May
  1.18, // Jun
  1.24, // Jul
  1.22, // Aug
  1.06, // Sep
  1.04, // Oct
  0.95, // Nov
  1.20, // Dec
];

export function computeCompetitorAverage(property, allProperties = []) {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const other of allProperties) {
    if (!other || other.id === property.id || !other.price) continue;
    const dist = calculateHaversineDistanceKm(property.coordinates, other.coordinates);
    const sameCategoryBoost = other.category === property.category ? 1.5 : 1.0;
    const w = (1 / (1 + (dist ?? 1500) / 500)) * sameCategoryBoost;
    weightedSum += other.price * w;
    totalWeight += w;
  }
  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : property.price;
}

export function computeRollingOccupancy(property, windowDays = 30, refDate = new Date()) {
  const bookings = (property.bookedDates || []).filter(
    (b) => (b.status || 'Confirmed').toUpperCase() !== 'CANCELLED'
  );
  const startMs = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());
  const endMs = startMs + windowDays * 86400000;
  let bookedNights = 0;

  for (const b of bookings) {
    const bStart = new Date(`${String(b.checkIn).split('T')[0]}T00:00:00.000Z`).getTime();
    const bEnd = new Date(`${String(b.checkOut).split('T')[0]}T00:00:00.000Z`).getTime();
    if (isNaN(bStart) || isNaN(bEnd)) continue;
    const overlapStart = Math.max(startMs, bStart);
    const overlapEnd = Math.min(endMs, bEnd);
    if (overlapEnd > overlapStart) {
      bookedNights += Math.round((overlapEnd - overlapStart) / 86400000);
    }
  }
  return {
    bookedNights: Math.min(windowDays, bookedNights),
    occupancyRate: Math.min(1, bookedNights / windowDays),
  };
}

export function calculateSmartPrice(property, allProperties = [], context = {}) {
  const {
    targetDate = new Date(),
    leadTimeDays = 14,
    isHoliday = false,
    rule = {},
  } = context;

  const basePrice = Number(rule.basePrice || property.price || 200);
  const minPrice = Number(rule.minPrice || Math.round(basePrice * 0.65));
  const maxPrice = Number(rule.maxPrice || Math.round(basePrice * 1.65));
  const weekendMult = Number(rule.weekendMultiplier || 1.18);
  const leadSens = Number(rule.leadTimeSensitivity ?? 0.15);

  const month = targetDate.getUTCMonth();
  const dayOfWeek = targetDate.getUTCDay();
  const isWeekend = dayOfWeek === 5 || dayOfWeek === 6;

  const seasonalFactor = Number(rule.seasonalMultiplier || SEASONAL_CURVE[month] || 1.0);
  const weekendFactor = isHoliday ? weekendMult + 0.10 : isWeekend ? weekendMult : 1.0;

  // Lead time: last-minute (<= 3 days) discounts slightly; far peak (>= 30 days) adds slight premium
  let leadTimeFactor = 1.0;
  if (leadTimeDays <= 3) leadTimeFactor = 1 - leadSens * 0.8;
  else if (leadTimeDays <= 7) leadTimeFactor = 1 - leadSens * 0.35;
  else if (leadTimeDays >= 30) leadTimeFactor = 1 + leadSens * 0.5;

  const { occupancyRate, bookedNights } = computeRollingOccupancy(property, 30, targetDate);
  // High occupancy pushes rate up; low occupancy keeps it competitive
  const occupancyFactor = Number((0.90 + occupancyRate * 0.35).toFixed(3));

  const competitorAvg = computeCompetitorAverage(property, allProperties);
  // Blend 70% host base anchor with 30% nearby competitor benchmark
  const anchoredBase = basePrice * 0.7 + competitorAvg * 0.3;

  const rawSuggested =
    anchoredBase * seasonalFactor * weekendFactor * leadTimeFactor * occupancyFactor;
  const suggestedPrice = Math.max(minPrice, Math.min(maxPrice, Math.round(rawSuggested)));
  const deltaPct = Math.round(((suggestedPrice - property.price) / Math.max(1, property.price)) * 100);

  return {
    propertyId: property.id,
    currentPrice: property.price,
    suggestedPrice,
    deltaPct,
    minPrice,
    maxPrice,
    competitorAvg,
    occupancyPct: Math.round(occupancyRate * 100),
    bookedNights30d: bookedNights,
    factors: {
      seasonal: Number(seasonalFactor.toFixed(2)),
      weekendOrHoliday: Number(weekendFactor.toFixed(2)),
      leadTime: Number(leadTimeFactor.toFixed(2)),
      occupancy: occupancyFactor,
    },
    isWeekend,
    isHoliday,
  };
}

/**
 * Constant-elasticity demand curve simulator:
 *   Occ(P) = clamp(baseOcc * (P_ref / P)^elasticity, 0.08, 0.96)
 */
export function simulatePriceRevenue(property, candidatePrice, options = {}) {
  const {
    baseOccupancy = 0.62,
    competitorAvg = property.price,
    elasticity = 1.35,
    daysInMonth = 30,
  } = options;

  const refPrice = Math.max(20, (property.price + competitorAvg) / 2);
  const price = Math.max(20, Number(candidatePrice));
  const expectedOcc = Math.max(0.08, Math.min(0.96, baseOccupancy * Math.pow(refPrice / price, elasticity)));
  const estimatedNights = Number((expectedOcc * daysInMonth).toFixed(1));
  const estimatedRevenue = Math.round(price * estimatedNights);

  const curOcc = Math.max(0.08, Math.min(0.96, baseOccupancy * Math.pow(refPrice / Math.max(20, property.price), elasticity)));
  const curRevenue = Math.round(property.price * curOcc * daysInMonth);
  const revenueDeltaPct = Math.round(((estimatedRevenue - curRevenue) / Math.max(1, curRevenue)) * 100);

  return {
    candidatePrice: price,
    expectedOccupancyPct: Math.round(expectedOcc * 100),
    estimatedBookedNights: estimatedNights,
    estimatedMonthlyRevenue: estimatedRevenue,
    currentMonthlyRevenue: curRevenue,
    revenueDeltaPct,
  };
}

export function generateRevenueCurve(property, competitorAvg, steps = 9) {
  const minP = Math.max(50, Math.round(property.price * 0.6));
  const maxP = Math.round(property.price * 1.5);
  const stepSize = Math.max(5, Math.round((maxP - minP) / (steps - 1)));
  const points = [];
  for (let i = 0; i < steps; i++) {
    const p = i === steps - 1 ? maxP : minP + i * stepSize;
    points.push(simulatePriceRevenue(property, p, { competitorAvg }));
  }
  return points;
}
