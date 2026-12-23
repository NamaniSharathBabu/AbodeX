/**
 * StayFinder / AbodeX Core Algorithms (Chapter 4 System Design)
 * Implements:
 * - 4.1.1 Location-Based Property Search, Geocoding & Haversine Distance
 * - 4.1.2 Weighted Property Comparison: S(p) = Σ (w_i * n_i(p))
 * - 4.1.3 Multi-Criteria Recommendation & Ranking
 * - 4.1.4 Booking Availability & Conflict Detection on [checkIn, checkOut)
 */

export const DESTINATION_COORDINATES = {
  malibu: { lat: 34.0259, lng: -118.7798, label: 'Malibu, California, US' },
  california: { lat: 34.0522, lng: -118.2437, label: 'California, United States' },
  aspen: { lat: 39.1911, lng: -106.8175, label: 'Aspen, Colorado, US' },
  colorado: { lat: 39.5501, lng: -105.7821, label: 'Colorado, United States' },
  santorini: { lat: 36.3932, lng: 25.4615, label: 'Santorini, Cyclades, Greece' },
  greece: { lat: 37.9838, lng: 23.7275, label: 'Greece' },
  florence: { lat: 43.7696, lng: 11.2558, label: 'Florence, Tuscany, Italy' },
  tuscany: { lat: 43.7711, lng: 11.2486, label: 'Tuscany, Italy' },
  italy: { lat: 41.8719, lng: 12.5674, label: 'Italy' },
  rovaniemi: { lat: 66.5039, lng: 25.7294, label: 'Rovaniemi, Lapland, Finland' },
  lapland: { lat: 67.9222, lng: 26.5046, label: 'Lapland, Finland' },
  finland: { lat: 61.9241, lng: 25.7482, label: 'Finland' },
  'lake tahoe': { lat: 39.0968, lng: -120.0324, label: 'Lake Tahoe, Nevada, US' },
  tahoe: { lat: 39.0968, lng: -120.0324, label: 'Lake Tahoe, Nevada, US' },
  'new york': { lat: 40.7128, lng: -74.006, label: 'New York, NY, US' },
  manhattan: { lat: 40.7831, lng: -73.9712, label: 'Manhattan, New York, US' },
  kyoto: { lat: 35.0116, lng: 135.7681, label: 'Kyoto, Kansai, Japan' },
  japan: { lat: 35.6762, lng: 139.6503, label: 'Japan' },
  ubud: { lat: -8.5069, lng: 115.2625, label: 'Ubud, Bali, Indonesia' },
  bali: { lat: -8.4095, lng: 115.1889, label: 'Bali, Indonesia' },
  indonesia: { lat: -8.4095, lng: 115.1889, label: 'Indonesia' },
  'bora bora': { lat: -16.5004, lng: -151.7415, label: 'Bora Bora, French Polynesia' },
  amboise: { lat: 47.4132, lng: 0.9831, label: 'Amboise, Loire Valley, France' },
  france: { lat: 46.2276, lng: 2.2137, label: 'France' },
  'joshua tree': { lat: 34.1347, lng: -116.3131, label: 'Joshua Tree, California, US' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad, Telangana, India' },
  goa: { lat: 15.2993, lng: 74.124, label: 'Goa, India' },
  manali: { lat: 32.2432, lng: 77.1892, label: 'Manali, Himachal Pradesh, India' },
  india: { lat: 17.385, lng: 78.4867, label: 'India' },
};

export function geocodeDestination(query, properties = []) {
  if (!query || !query.trim()) return null;
  const normalized = query.toLowerCase().trim();

  for (const [key, coords] of Object.entries(DESTINATION_COORDINATES)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return coords;
    }
  }

  const matchedProp = properties.find(
    (p) =>
      p.city?.toLowerCase().includes(normalized) ||
      p.location?.toLowerCase().includes(normalized) ||
      p.country?.toLowerCase().includes(normalized)
  );
  if (matchedProp && matchedProp.coordinates) {
    return {
      lat: matchedProp.coordinates.lat,
      lng: matchedProp.coordinates.lng,
      label: matchedProp.location,
    };
  }

  return null;
}

export function calculateHaversineDistanceKm(coord1, coord2) {
  if (!coord1 || !coord2 || coord1.lat == null || coord2.lat == null) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(coord2.lat - coord1.lat);
  const dLng = toRad(coord2.lng - coord1.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(coord1.lat)) *
      Math.cos(toRad(coord2.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function getPropertyPOIs(property) {
  if (property.nearbyPOIs && property.nearbyPOIs.length > 0) {
    return property.nearbyPOIs;
  }

  const city = property.city || 'City Center';
  const categoryPOIs = {
    beachfront: [
      { name: `${city} Private Cove & Beach`, category: 'Tourist Attraction', distanceKm: 0.2, walkMins: 3 },
      { name: `${city} Coastal Pier & Boardwalk`, category: 'Landmark', distanceKm: 1.8, walkMins: 22 },
      { name: 'Pacific Coast Highway Transit Stop', category: 'Transportation', distanceKm: 0.9, walkMins: 11 },
      { name: 'Oceanfront Seafood & Sunset Grill', category: 'Dining', distanceKm: 1.2, walkMins: 15 },
    ],
    cabins: [
      { name: `${city} Gondola & Ski Base Lift`, category: 'Tourist Attraction', distanceKm: 2.1, walkMins: 25 },
      { name: 'Alpine Ridge National Trailhead', category: 'Nature & Parks', distanceKm: 0.4, walkMins: 5 },
      { name: `${city} Mountain Shuttle Terminal`, category: 'Transportation', distanceKm: 1.5, walkMins: 18 },
      { name: 'Nordic Timber Roastery & Cafe', category: 'Dining', distanceKm: 1.1, walkMins: 14 },
    ],
    'iconic-cities': [
      { name: `${city} Contemporary Art Museum`, category: 'Tourist Attraction', distanceKm: 0.5, walkMins: 6 },
      { name: 'Central Metro / Subway Express Hub', category: 'Transportation', distanceKm: 0.3, walkMins: 4 },
      { name: `${city} Financial & Tech District`, category: 'Business Center', distanceKm: 1.4, walkMins: 17 },
      { name: 'Michelin Star Bistro & Rooftop Lounge', category: 'Dining', distanceKm: 0.4, walkMins: 5 },
    ],
  };

  return (
    categoryPOIs[property.category] || [
      { name: `${city} Historic Cultural Center`, category: 'Tourist Attraction', distanceKm: 0.8, walkMins: 10 },
      { name: `${city} Central Transit Station`, category: 'Transportation', distanceKm: 1.4, walkMins: 17 },
      { name: `${city} Panorama Viewpoint`, category: 'Landmark', distanceKm: 0.6, walkMins: 8 },
      { name: `Artisanal Local Market & Dining Hub`, category: 'Dining', distanceKm: 0.9, walkMins: 11 },
    ]
  );
}

export function normalizeDateString(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
}

export function validateBookingDates(checkIn, checkOut) {
  const startStr = normalizeDateString(checkIn);
  const endStr = normalizeDateString(checkOut);

  if (!startStr || !endStr) {
    return { valid: false, error: 'Both check-in and check-out dates are required.' };
  }

  const start = new Date(startStr);
  const end = new Date(endStr);

  if (end <= start) {
    return {
      valid: false,
      error: 'Check-out date must occur after the check-in date.',
    };
  }

  const nights = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return { valid: true, checkIn: startStr, checkOut: endStr, nights };
}

export function checkDateRangeOverlap(requestedCheckIn, requestedCheckOut, existingBookings = []) {
  const validation = validateBookingDates(requestedCheckIn, requestedCheckOut);
  if (!validation.valid) {
    return {
      hasConflict: true,
      reason: validation.error,
      conflictingBookings: [],
    };
  }

  const reqStart = new Date(validation.checkIn).getTime();
  const reqEnd = new Date(validation.checkOut).getTime();

  const conflicts = existingBookings.filter((booking) => {
    const status = (booking.status || 'Confirmed').toUpperCase();
    if (status === 'CANCELLED') return false;

    const exStartStr = normalizeDateString(booking.checkIn);
    const exEndStr = normalizeDateString(booking.checkOut);
    if (!exStartStr || !exEndStr) return false;

    const exStart = new Date(exStartStr).getTime();
    const exEnd = new Date(exEndStr).getTime();

    return exStart < reqEnd && exEnd > reqStart;
  });

  return {
    hasConflict: conflicts.length > 0,
    reason:
      conflicts.length > 0
        ? `Selected dates overlap with an existing reservation (${conflicts[0].checkIn} to ${conflicts[0].checkOut}). Please choose different dates.`
        : null,
    conflictingBookings: conflicts,
    nights: validation.nights,
  };
}

export const DEFAULT_COMPARISON_WEIGHTS = {
  price: 25,
  rating: 25,
  distance: 15,
  amenities: 15,
  capacity: 10,
  availability: 10,
};

export function computePriceBounds(allProperties = [], maxBudget = 1000) {
  let minPrice = 100;
  let maxPrice = Math.max(maxBudget || 1000, 950);
  for (let i = 0; i < allProperties.length; i++) {
    const p = allProperties[i]?.price || 0;
    if (p < minPrice) minPrice = p;
    if (p > maxPrice) maxPrice = p;
  }
  return { minPrice, maxPrice, priceSpread: Math.max(1, maxPrice - minPrice) };
}

export function calculateSuitabilityScore(property, context = {}) {
  const {
    allProperties = [property],
    priceBounds = null,
    weights = DEFAULT_COMPARISON_WEIGHTS,
    targetCoords = null,
    requestedGuests = 2,
    selectedAmenities = [],
    checkIn = '',
    checkOut = '',
    bookingsByProperty = {},
    maxBudget = 1000,
  } = context;

  const { minPrice, priceSpread } = priceBounds || computePriceBounds(allProperties, maxBudget);
  const nPrice = Math.max(0, Math.min(1, 1 - (property.price - minPrice) / priceSpread));

  const rawRating = property.rating || 4.5;
  const ratingNorm = Math.max(0, Math.min(1, (rawRating - 4.0) / 1.0));
  const reviewBonus = Math.min(0.15, (property.reviewCount || 0) / 1000);
  const nRating = Math.max(0, Math.min(1, ratingNorm * 0.9 + reviewBonus));

  let nDistance = (property.ratingBreakdown?.location || 4.8) / 5.0;
  let distanceKm = null;
  if (targetCoords && property.coordinates) {
    distanceKm = calculateHaversineDistanceKm(targetCoords, property.coordinates);
    if (distanceKm !== null) {
      nDistance = Math.max(0.15, Math.min(1, 1 / (1 + distanceKm / 120)));
    }
  }

  const propAmenities = property.amenities || [];
  let nAmenities = Math.min(1, propAmenities.length / 12);
  if (selectedAmenities && selectedAmenities.length > 0) {
    const matchedCount = selectedAmenities.filter((reqAmenity) =>
      propAmenities.some((pa) => pa.toLowerCase().includes(reqAmenity.toLowerCase()))
    ).length;
    const matchRatio = matchedCount / selectedAmenities.length;
    nAmenities = matchRatio * 0.8 + Math.min(0.2, propAmenities.length / 60);
  }

  const guestReq = Math.max(1, requestedGuests || 1);
  const propCap = property.guests || 2;
  let nCapacity = 1.0;
  if (propCap < guestReq) {
    nCapacity = Math.max(0, propCap / guestReq - 0.3);
  } else {
    const extra = propCap - guestReq;
    nCapacity = Math.max(0.6, Math.min(1, 1 - extra * 0.04));
  }

  const propBookings = [
    ...(property.bookedDates || []),
    ...(bookingsByProperty[property.id] || []),
  ];
  let isAvailable = true;
  if (checkIn && checkOut) {
    const overlap = checkDateRangeOverlap(checkIn, checkOut, propBookings);
    isAvailable = !overlap.hasConflict;
  }
  const nAvailability = isAvailable ? 1.0 : 0.0;

  const totalWeight =
    (weights.price || 0) +
    (weights.rating || 0) +
    (weights.distance || 0) +
    (weights.amenities || 0) +
    (weights.capacity || 0) +
    (weights.availability || 0) || 100;

  const w = {
    price: (weights.price || 0) / totalWeight,
    rating: (weights.rating || 0) / totalWeight,
    distance: (weights.distance || 0) / totalWeight,
    amenities: (weights.amenities || 0) / totalWeight,
    capacity: (weights.capacity || 0) / totalWeight,
    availability: (weights.availability || 0) / totalWeight,
  };

  const normalizedCriteria = {
    price: Number(nPrice.toFixed(3)),
    rating: Number(nRating.toFixed(3)),
    distance: Number(nDistance.toFixed(3)),
    amenities: Number(nAmenities.toFixed(3)),
    capacity: Number(nCapacity.toFixed(3)),
    availability: Number(nAvailability.toFixed(3)),
  };

  const weightedContributions = {
    price: Number((w.price * nPrice).toFixed(3)),
    rating: Number((w.rating * nRating).toFixed(3)),
    distance: Number((w.distance * nDistance).toFixed(3)),
    amenities: Number((w.amenities * nAmenities).toFixed(3)),
    capacity: Number((w.capacity * nCapacity).toFixed(3)),
    availability: Number((w.availability * nAvailability).toFixed(3)),
  };

  const scoreRaw =
    weightedContributions.price +
    weightedContributions.rating +
    weightedContributions.distance +
    weightedContributions.amenities +
    weightedContributions.capacity +
    weightedContributions.availability;

  const scorePercent = Math.round(scoreRaw * 100);

  return {
    propertyId: property.id,
    score: Number(scoreRaw.toFixed(3)),
    scorePercent,
    isAvailable,
    distanceKm,
    normalizedCriteria,
    weights: w,
    weightedContributions,
  };
}

export function rankProperties(properties, context = {}) {
  const priceBounds = context.priceBounds || computePriceBounds(properties, context.maxBudget || 1000);
  const evaluated = properties.map((prop) => {
    const evaluation = calculateSuitabilityScore(prop, {
      ...context,
      allProperties: properties,
      priceBounds,
    });
    return {
      ...prop,
      suitability: evaluation,
    };
  });
  return evaluated.sort((a, b) => b.suitability.score - a.suitability.score);
}

// ============================================================================
// Pareto-Optimal (Skyline) Frontier Detection
// ============================================================================
const CRITERIA_KEYS = ['price', 'rating', 'distance', 'amenities', 'capacity', 'availability'];

export function computeParetoFrontier(scoredProperties) {
  return scoredProperties.map((cand, i) => {
    const cA = cand.suitability?.normalizedCriteria;
    const dominatedBy = [];
    if (cA) {
      for (let j = 0; j < scoredProperties.length; j++) {
        if (i === j) continue;
        const other = scoredProperties[j];
        const cB = other.suitability?.normalizedCriteria;
        if (!cB) continue;
        let allAtLeastAsGood = true;
        let strictlyBetter = false;
        for (const k of CRITERIA_KEYS) {
          if (cB[k] < cA[k] - 1e-9) {
            allAtLeastAsGood = false;
            break;
          }
          if (cB[k] > cA[k] + 1e-9) {
            strictlyBetter = true;
          }
        }
        if (allAtLeastAsGood && strictlyBetter) {
          dominatedBy.push(other.id);
        }
      }
    }
    return {
      ...cand,
      suitability: {
        ...cand.suitability,
        isParetoOptimal: dominatedBy.length === 0,
        dominatedBy,
      },
    };
  });
}

// ============================================================================
// TOPSIS (Technique for Order of Preference by Similarity to Ideal Solution)
// ============================================================================
export function rankPropertiesTOPSIS(properties, context = {}) {
  if (!properties.length) return [];
  const priceBounds = context.priceBounds || computePriceBounds(properties, context.maxBudget || 1000);
  const base = properties.map((prop) => ({
    ...prop,
    suitability: calculateSuitabilityScore(prop, {
      ...context,
      allProperties: properties,
      priceBounds,
    }),
  }));

  // Vector normalization denominator per criterion
  const denom = {};
  for (const k of CRITERIA_KEYS) {
    let sumSq = 0;
    for (const item of base) {
      const v = item.suitability.normalizedCriteria[k] || 0;
      sumSq += v * v;
    }
    denom[k] = Math.sqrt(sumSq) || 1;
  }

  const w = base[0].suitability.weights;
  const weighted = base.map((item) => {
    const vec = {};
    for (const k of CRITERIA_KEYS) {
      vec[k] = (item.suitability.normalizedCriteria[k] / denom[k]) * w[k];
    }
    return vec;
  });

  // All normalized criteria are benefit criteria (higher is better)
  const idealBest = {};
  const idealWorst = {};
  for (const k of CRITERIA_KEYS) {
    idealBest[k] = Math.max(...weighted.map((v) => v[k]));
    idealWorst[k] = Math.min(...weighted.map((v) => v[k]));
  }

  const scored = base.map((item, idx) => {
    let dPlus = 0;
    let dMinus = 0;
    for (const k of CRITERIA_KEYS) {
      const diffP = weighted[idx][k] - idealBest[k];
      const diffM = weighted[idx][k] - idealWorst[k];
      dPlus += diffP * diffP;
      dMinus += diffM * diffM;
    }
    dPlus = Math.sqrt(dPlus);
    dMinus = Math.sqrt(dMinus);
    const closeness = dPlus + dMinus > 0 ? dMinus / (dPlus + dMinus) : 0.5;
    return {
      ...item,
      suitability: {
        ...item.suitability,
        wsmScore: item.suitability.score,
        topsisScore: Number(closeness.toFixed(3)),
        distanceToIdeal: Number(dPlus.toFixed(4)),
        distanceToAntiIdeal: Number(dMinus.toFixed(4)),
        score: Number(closeness.toFixed(3)),
        scorePercent: Math.round(closeness * 100),
        method: 'TOPSIS',
      },
    };
  });

  scored.sort((a, b) => b.suitability.score - a.suitability.score);
  return computeParetoFrontier(scored);
}

// Counterfactual "Why Not #1?" explanation for WSM rankings
export function attachCounterfactuals(rankedProperties, context = {}) {
  if (rankedProperties.length < 2) return rankedProperties;
  const leader = rankedProperties[0];
  const { priceSpread } = computePriceBounds(rankedProperties, context.maxBudget || 1000);
  const wPrice = leader.suitability?.weights?.price || 0.25;

  return rankedProperties.map((item, idx) => {
    if (idx === 0) {
      return {
        ...item,
        suitability: {
          ...item.suitability,
          whyNotFirst: 'Top-ranked match for your current weights',
        },
      };
    }
    const gap = Math.max(0, (leader.suitability.wsmScore ?? leader.suitability.score) - (item.suitability.wsmScore ?? item.suitability.score));
    const neededPriceDrop = wPrice > 0.01 ? Math.ceil((gap / wPrice) * priceSpread) : null;
    let reason = `Trails #1 by ${Math.round(gap * 100)} pts`;
    if (item.suitability.dominatedBy?.length > 0) {
      reason = `Strictly dominated by #1-tier listing(s) on all criteria`;
    } else if (neededPriceDrop && neededPriceDrop > 0 && neededPriceDrop < item.price * 0.6) {
      reason = `Would overtake #1 if price dropped by ~$${neededPriceDrop}/night`;
    } else if ((item.suitability.normalizedCriteria?.distance ?? 1) < (leader.suitability.normalizedCriteria?.distance ?? 0) - 0.15) {
      reason = `Further from target location than #1`;
    } else if ((item.suitability.normalizedCriteria?.rating ?? 1) < (leader.suitability.normalizedCriteria?.rating ?? 0) - 0.1) {
      reason = `Lower review-weighted rating than #1`;
    }
    return {
      ...item,
      suitability: {
        ...item.suitability,
        whyNotFirst: reason,
        neededPriceDrop,
      },
    };
  });
}

// ============================================================================
// Split-Stay Itinerary Builder (2-Property Partition on [checkIn, checkOut))
// ============================================================================
function addDaysStr(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export function findSplitStayItineraries(properties, options = {}) {
  const {
    checkIn,
    checkOut,
    requestedGuests = 2,
    bookingsByProperty = {},
    maxTransferKm = 2500,
    minLegNights = 1,
    maxResults = 6,
  } = options;

  const val = validateBookingDates(checkIn, checkOut);
  if (!val.valid || val.nights < minLegNights * 2) return [];

  const capEligible = properties.filter((p) => (p.guests || 2) >= requestedGuests);
  const itineraries = [];

  for (let split = minLegNights; split <= val.nights - minLegNights; split++) {
    const midDate = addDaysStr(val.checkIn, split);
    const leg1Nights = split;
    const leg2Nights = val.nights - split;

    const firstAvail = [];
    const secondAvail = [];

    for (const p of capEligible) {
      const allBookings = [...(p.bookedDates || []), ...(bookingsByProperty[p.id] || [])];
      if (!checkDateRangeOverlap(val.checkIn, midDate, allBookings).hasConflict) {
        firstAvail.push(p);
      }
      if (!checkDateRangeOverlap(midDate, val.checkOut, allBookings).hasConflict) {
        secondAvail.push(p);
      }
    }

    for (const a of firstAvail) {
      for (const b of secondAvail) {
        if (a.id === b.id) continue;
        const transferKm = calculateHaversineDistanceKm(a.coordinates, b.coordinates) ?? 0;
        if (transferKm > maxTransferKm) continue;
        const totalCost =
          a.price * leg1Nights +
          b.price * leg2Nights +
          (a.cleaningFee || 0) +
          (b.cleaningFee || 0);
        const avgRating = ((a.rating || 4.8) * leg1Nights + (b.rating || 4.8) * leg2Nights) / val.nights;
        const distScore = 1 / (1 + transferKm / 100);
        const compositeScore = Number((distScore * 0.45 + (avgRating / 5.0) * 0.35 + Math.max(0, 1 - totalCost / (val.nights * 900)) * 0.2).toFixed(3));
        itineraries.push({
          id: `split-${a.id}-${b.id}-${midDate}`,
          splitDate: midDate,
          totalNights: val.nights,
          transferKm,
          totalCost: Math.round(totalCost),
          avgRating: Number(avgRating.toFixed(2)),
          score: compositeScore,
          scorePercent: Math.round(compositeScore * 100),
          leg1: { property: a, checkIn: val.checkIn, checkOut: midDate, nights: leg1Nights },
          leg2: { property: b, checkIn: midDate, checkOut: val.checkOut, nights: leg2Nights },
        });
      }
    }
  }

  // Deduplicate keeping best split date per (A, B) pair
  const bestByPair = new Map();
  for (const it of itineraries) {
    const key = `${it.leg1.property.id}::${it.leg2.property.id}`;
    const prev = bestByPair.get(key);
    if (!prev || it.score > prev.score) bestByPair.set(key, it);
  }

  return Array.from(bestByPair.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);
}
