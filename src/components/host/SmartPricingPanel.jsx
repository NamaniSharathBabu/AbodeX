import React, { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
import {
  TrendingUp,
  Sliders,
  Sparkles,
  CheckCircle2,
  Calendar,
  MapPin,
  DollarSign,
  Percent,
} from 'lucide-react';
import {
  calculateSmartPrice,
  simulatePriceRevenue,
  generateRevenueCurve,
} from '../../utils/pricingEngine';

const API_BASE = 'http://localhost:5000';

export const SmartPricingPanel = ({
  properties = [],
  token,
  onApplyPrice,
  showToast,
}) => {
  const [selectedId, setSelectedId] = useState(properties[0]?.id || '');
  const [targetDate, setTargetDate] = useState('2026-07-17');
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [isHoliday, setIsHoliday] = useState(false);
  const [simPrice, setSimPrice] = useState(properties[0]?.price || 350);
  const [saving, setSaving] = useState(false);

  const selectedProp = useMemo(
    () => properties.find((p) => p.id === selectedId) || properties[0],
    [properties, selectedId]
  );

  useEffect(() => {
    if (selectedProp) {
      setSimPrice(selectedProp.price);
    }
  }, [selectedProp?.id, selectedProp?.price]);

  const recommendation = useMemo(() => {
    if (!selectedProp) return null;
    return calculateSmartPrice(selectedProp, properties, {
      targetDate: new Date(`${targetDate}T00:00:00.000Z`),
      leadTimeDays: Number(leadTimeDays),
      isHoliday,
    });
  }, [selectedProp, properties, targetDate, leadTimeDays, isHoliday]);

  const simulation = useMemo(() => {
    if (!selectedProp || !recommendation) return null;
    return simulatePriceRevenue(selectedProp, simPrice, {
      competitorAvg: recommendation.competitorAvg,
    });
  }, [selectedProp, simPrice, recommendation]);

  const revenueCurve = useMemo(() => {
    if (!selectedProp || !recommendation) return [];
    return generateRevenueCurve(selectedProp, recommendation.competitorAvg, 9);
  }, [selectedProp, recommendation]);

  const maxCurveRev = useMemo(
    () => Math.max(1, ...revenueCurve.map((pt) => pt.estimatedMonthlyRevenue)),
    [revenueCurve]
  );

  const handleApply = async (priceToApply) => {
    if (!selectedProp) return;
    try {
      setSaving(true);
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.put(
        `${API_BASE}/api/properties/${selectedProp.id}`,
        { price: Number(priceToApply) },
        { headers }
      );
      await axios
        .put(
          `${API_BASE}/api/properties/${selectedProp.id}/pricing-rule`,
          {
            basePrice: Number(priceToApply),
            minPrice: recommendation?.minPrice || Math.round(priceToApply * 0.65),
            maxPrice: recommendation?.maxPrice || Math.round(priceToApply * 1.65),
            weekendMultiplier: 1.18,
            seasonalMultiplier: recommendation?.factors?.seasonal || 1.0,
            leadTimeSensitivity: 0.15,
            autoApply: false,
          },
          { headers }
        )
        .catch(() => {});
      if (onApplyPrice) await onApplyPrice();
      showToast?.(
        `Updated nightly rate to $${priceToApply} (price-drop alerts dispatched if lowered).`,
        'success'
      );
    } catch {
      showToast?.(
        `Simulated rate $${priceToApply}/night ready (connect PostgreSQL to persist).`,
        'info'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!selectedProp || !recommendation || !simulation) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-borderLight text-center text-sm text-secondary">
        No listings available for dynamic pricing simulation.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Property Selector */}
      <div className="bg-white rounded-3xl p-6 border border-borderLight shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Dynamic & Smart Pricing Engine</span>
          </div>
          <h2 className="text-xl font-extrabold text-dark">
            Smart Price Recommendation & Revenue Simulator
          </h2>
          <p className="text-xs text-secondary">
            Combines seasonality, weekend/holiday surges, inverse-distance competitor averages, lead time, and 30-day occupancy density.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedProp.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="p-2.5 rounded-xl border border-borderLight text-xs font-bold text-dark bg-white max-w-[260px]"
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.city} — {p.title.slice(0, 28)} (${p.price})
              </option>
            ))}
          </select>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="p-2.5 rounded-xl border border-borderLight text-xs font-semibold text-dark"
          />
          <label className="flex items-center gap-1.5 text-xs font-bold text-dark cursor-pointer px-3 py-2 rounded-xl border border-borderLight bg-gray-50">
            <input
              type="checkbox"
              checked={isHoliday}
              onChange={(e) => setIsHoliday(e.target.checked)}
              className="accent-airbnb"
            />
            <span>Holiday Surge</span>
          </label>
        </div>
      </div>

      {/* Pricing Recommendation Summary + Factor Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-borderLight space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-secondary uppercase tracking-wider">
              AI-Suggested Nightly Rate
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                recommendation.deltaPct >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {recommendation.deltaPct >= 0 ? `+${recommendation.deltaPct}%` : `${recommendation.deltaPct}%`}
            </span>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-extrabold text-dark">
              ${recommendation.suggestedPrice}
            </span>
            <span className="text-xs text-secondary line-through">
              Current: ${recommendation.currentPrice}
            </span>
          </div>

          <p className="text-xs text-secondary">
            Safe bounds: <strong className="text-dark">${recommendation.minPrice}</strong> –{' '}
            <strong className="text-dark">${recommendation.maxPrice}</strong> · Nearby comps avg:{' '}
            <strong className="text-dark">${recommendation.competitorAvg}/night</strong>
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="text-[11px] text-secondary font-semibold">Seasonality</div>
              <div className="text-sm font-extrabold text-dark">{recommendation.factors.seasonal}×</div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="text-[11px] text-secondary font-semibold">
                {recommendation.isHoliday ? 'Holiday' : recommendation.isWeekend ? 'Weekend' : 'Weekday'}
              </div>
              <div className="text-sm font-extrabold text-dark">{recommendation.factors.weekendOrHoliday}×</div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="text-[11px] text-secondary font-semibold">Lead Time ({leadTimeDays}d)</div>
              <div className="text-sm font-extrabold text-dark">{recommendation.factors.leadTime}×</div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="text-[11px] text-secondary font-semibold">30d Occupancy ({recommendation.occupancyPct}%)</div>
              <div className="text-sm font-extrabold text-dark">{recommendation.factors.occupancy}×</div>
            </div>
          </div>

          <div className="pt-1">
            <label className="text-[11px] font-bold text-secondary block mb-1">
              Booking Lead Time: {leadTimeDays} days
            </label>
            <input
              type="range"
              min="1"
              max="45"
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(Number(e.target.value))}
              className="w-full accent-airbnb cursor-pointer"
            />
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleApply(recommendation.suggestedPrice)}
            className="w-full py-2.5 px-4 rounded-xl bg-airbnb hover:bg-airbnbDark text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Apply Suggested Rate (${recommendation.suggestedPrice})</span>
          </button>
        </div>

        {/* Interactive Smart Price Simulator Slider */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-borderLight space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-airbnb" />
              <h3 className="text-base font-extrabold text-dark">
                Smart Price Simulator — Estimated Revenue vs. Expected Occupancy
              </h3>
            </div>
            <button
              type="button"
              onClick={() => handleApply(simPrice)}
              disabled={saving}
              className="px-3.5 py-1.5 rounded-xl bg-dark hover:bg-black text-white text-xs font-bold transition cursor-pointer"
            >
              Set Simulated Rate (${simPrice})
            </button>
          </div>

          {/* Slider */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-secondary">Simulated Nightly Price</span>
              <span className="text-lg font-extrabold text-airbnb">${simPrice} / night</span>
            </div>
            <input
              type="range"
              min={Math.max(50, Math.round(selectedProp.price * 0.5))}
              max={Math.round(selectedProp.price * 1.7)}
              step="5"
              value={simPrice}
              onChange={(e) => setSimPrice(Number(e.target.value))}
              className="w-full accent-airbnb cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-secondary font-semibold">
              <span>${Math.max(50, Math.round(selectedProp.price * 0.5))}</span>
              <span>Current: ${selectedProp.price}</span>
              <span>${Math.round(selectedProp.price * 1.7)}</span>
            </div>
          </div>

          {/* Live KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                <span>Est. Monthly Revenue</span>
                <DollarSign className="w-4 h-4" />
              </div>
              <p className="text-2xl font-extrabold text-dark mt-1">
                ${simulation.estimatedMonthlyRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] font-bold text-emerald-700">
                {simulation.revenueDeltaPct >= 0 ? `+${simulation.revenueDeltaPct}%` : `${simulation.revenueDeltaPct}%`} vs. current
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200/70">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                <span>Expected Occupancy</span>
                <Percent className="w-4 h-4" />
              </div>
              <p className="text-2xl font-extrabold text-dark mt-1">
                {simulation.expectedOccupancyPct}%
              </p>
              <p className="text-[11px] text-secondary">
                ~{simulation.estimatedBookedNights} booked nights / 30d
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
              <div className="flex items-center justify-between text-xs font-semibold text-secondary">
                <span>Competitor Benchmark</span>
                <MapPin className="w-4 h-4 text-airbnb" />
              </div>
              <p className="text-2xl font-extrabold text-dark mt-1">
                ${recommendation.competitorAvg}
              </p>
              <p className="text-[11px] text-secondary">
                Inverse-distance Haversine avg
              </p>
            </div>
          </div>

          {/* Revenue Curve Bar Visualization */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-dark">
              Elastic Demand Curve (Click any bar to simulate)
            </div>
            <div className="grid grid-cols-9 gap-2 items-end h-32 pt-4 px-2 bg-gray-50 rounded-2xl border border-gray-100">
              {revenueCurve.map((pt) => {
                const heightPct = Math.max(18, Math.round((pt.estimatedMonthlyRevenue / maxCurveRev) * 100));
                const isSelected = Math.abs(pt.candidatePrice - simPrice) <= 15;
                return (
                  <button
                    key={pt.candidatePrice}
                    type="button"
                    onClick={() => setSimPrice(pt.candidatePrice)}
                    className="flex flex-col items-center gap-1 h-full justify-end group cursor-pointer"
                    title={`$${pt.candidatePrice}/night → $${pt.estimatedMonthlyRevenue.toLocaleString()}/mo (${pt.expectedOccupancyPct}% occ)`}
                  >
                    <span className="text-[9px] font-bold text-secondary group-hover:text-dark">
                      {pt.expectedOccupancyPct}%
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        isSelected ? 'bg-airbnb' : 'bg-dark/75 group-hover:bg-airbnb/80'
                      }`}
                    />
                    <span className="text-[10px] font-mono font-bold text-dark pb-1">
                      ${pt.candidatePrice}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
