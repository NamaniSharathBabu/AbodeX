import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PropertyCard } from '../components/property/PropertyCard';
import { MapPlaceholder } from '../components/search/MapPlaceholder';
import { FilterModal } from '../components/common/FilterModal';
import { useSearch } from '../context/SearchContext';
import { findSplitStayItineraries } from '../utils/stayfinderAlgorithms';
import {
  Map as MapIcon,
  List,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  Award,
  ShieldCheck,
  Check,
  ArrowRight,
  GitBranch,
  MapPin,
} from 'lucide-react';

export const SearchResultsPage = () => {
  const {
    allProperties,
    filteredProperties,
    destination,
    totalGuests,
    checkIn,
    checkOut,
    sortBy,
    setSortBy,
    resetFilters,
  } = useSearch();

  const [mobileView, setMobileView] = useState('list'); // 'list' or 'map'
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState(null);
  const [superhostOnly, setSuperhostOnly] = useState(false);
  const [instantBookOnly, setInstantBookOnly] = useState(false);
  const [showSplitStays, setShowSplitStays] = useState(false);

  const displayedProperties = filteredProperties.filter((p) => {
    if (superhostOnly && !p.isSuperhost) return false;
    return true;
  });

  // Split-Stay Itinerary Builder: automatically computed for peak-season multi-night stays
  const splitStart = checkIn || '2026-08-10';
  const splitEnd = checkOut || '2026-08-17';
  const splitItineraries = useMemo(() => {
    if (!showSplitStays && displayedProperties.length > 0) return [];
    return findSplitStayItineraries(allProperties, {
      checkIn: splitStart,
      checkOut: splitEnd,
      requestedGuests: totalGuests || 2,
      maxTransferKm: 15000,
      minLegNights: 2,
      maxResults: 4,
    });
  }, [allProperties, splitStart, splitEnd, totalGuests, showSplitStays, displayedProperties.length]);

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Top Filter Chips & Search Context Header */}
      <div className="border-b border-borderLight bg-white sticky top-20 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Summary Breadcrumbs */}
          <div className="text-xs text-secondary">
            <span className="font-bold text-dark text-sm">
              {displayedProperties.length} {displayedProperties.length === 1 ? 'stay' : 'stays'}
            </span>
            {destination && <span> in <strong className="text-dark capitalize">{destination}</strong></span>}
            {totalGuests > 1 && <span> · {totalGuests} guests</span>}
            {checkIn && <span> · {checkIn}</span>}
          </div>

          {/* Quick Filter Chips & Smart Sort Selector */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <div className="flex items-center gap-1.5 border border-borderLight rounded-full py-1 px-3 bg-gray-50 text-xs shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-airbnb" />
              <span className="font-bold text-secondary">Rank by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent font-extrabold text-dark focus:outline-none cursor-pointer"
              >
                <option value="recommended">Smart Match S(p)</option>
                <option value="budget">Best Value / Budget</option>
                <option value="rating">Top Rated</option>
                <option value="distance">Nearest Distance</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="capacity">Group Capacity Fit</option>
              </select>
            </div>

            <button
              onClick={() => setFilterModalOpen(true)}
              className="flex items-center gap-2 border border-borderLight hover:border-dark rounded-full py-1.5 px-3.5 text-xs font-semibold text-dark transition shrink-0 bg-white cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            <button
              onClick={() => setSuperhostOnly(!superhostOnly)}
              className={`flex items-center gap-1.5 border rounded-full py-1.5 px-3.5 text-xs font-semibold transition shrink-0 ${
                superhostOnly
                  ? 'border-dark bg-dark text-white'
                  : 'border-borderLight hover:border-dark text-dark bg-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Superhosts</span>
            </button>

            <button
              onClick={() => setInstantBookOnly(!instantBookOnly)}
              className={`flex items-center gap-1.5 border rounded-full py-1.5 px-3.5 text-xs font-semibold transition shrink-0 ${
                instantBookOnly
                  ? 'border-dark bg-dark text-white'
                  : 'border-borderLight hover:border-dark text-dark bg-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Free cancellation</span>
            </button>

            <button
              onClick={() => setShowSplitStays((prev) => !prev)}
              className={`flex items-center gap-1.5 border rounded-full py-1.5 px-3.5 text-xs font-bold transition shrink-0 cursor-pointer ${
                showSplitStays
                  ? 'border-airbnb bg-airbnb text-white'
                  : 'border-borderLight hover:border-airbnb text-dark bg-white'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Split-Stay Builder</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: Properties List (70% on desktop) */}
        <div
          className={`w-full lg:w-[65%] xl:w-[70%] overflow-y-auto p-4 sm:p-6 lg:p-8 ${
            mobileView === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Split-Stay Itinerary Builder Section (auto-shown on 0 matches or when toggled) */}
          {(showSplitStays || displayedProperties.length === 0) && splitItineraries.length > 0 && (
            <div className="mb-8 p-5 rounded-3xl bg-gradient-to-br from-rose-50/70 to-amber-50/50 border border-rose-200/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-airbnb">
                    <GitBranch className="w-4 h-4" />
                    <span>Split-Stay Itinerary Builder ({splitStart} → {splitEnd})</span>
                  </div>
                  <p className="text-xs text-secondary mt-0.5">
                    Conflict-free 2-property combinations partitioned on half-open intervals [a, s) + [s, b), ranked by Haversine transfer proximity & value.
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-rose-200 text-dark">
                  {splitItineraries.length} valid pairs found
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {splitItineraries.map((it) => (
                  <div key={it.id} className="bg-white rounded-2xl p-4 border border-borderLight shadow-2xs space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-dark">
                        Split on {it.splitDate} ({it.leg1.nights}n + {it.leg2.nights}n)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                        {it.scorePercent}% Match
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <Link
                        to={`/rooms/${it.leg1.property.id}`}
                        className="flex-1 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200/80 transition"
                      >
                        <div className="font-bold text-dark truncate">{it.leg1.property.city}</div>
                        <div className="text-[11px] text-secondary truncate">{it.leg1.property.title}</div>
                        <div className="text-[11px] font-bold text-airbnb mt-1">
                          ${it.leg1.property.price}/n · {it.leg1.nights} nights
                        </div>
                      </Link>
                      <ArrowRight className="w-4 h-4 text-airbnb shrink-0" />
                      <Link
                        to={`/rooms/${it.leg2.property.id}`}
                        className="flex-1 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200/80 transition"
                      >
                        <div className="font-bold text-dark truncate">{it.leg2.property.city}</div>
                        <div className="text-[11px] text-secondary truncate">{it.leg2.property.title}</div>
                        <div className="text-[11px] font-bold text-airbnb mt-1">
                          ${it.leg2.property.price}/n · {it.leg2.nights} nights
                        </div>
                      </Link>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-secondary pt-1 border-t border-gray-100">
                      <span className="flex items-center gap-1 font-semibold">
                        <MapPin className="w-3.5 h-3.5 text-airbnb" />
                        Transfer: {it.transferKm} km
                      </span>
                      <span className="font-extrabold text-dark">
                        Combined Total: ${it.totalCost.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {displayedProperties.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {displayedProperties.map((property, idx) => (
                <div
                  key={property.id}
                  onMouseEnter={() => setHighlightedId(property.id)}
                  onMouseLeave={() => setHighlightedId(null)}
                >
                  <PropertyCard
                    property={property}
                    rankIndex={sortBy === 'recommended' ? idx : null}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center flex flex-col items-center justify-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-secondary">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-dark">No stays match your criteria</h3>
              <p className="text-sm text-secondary">
                Try expanding your search radius, adjusting dates or removing some filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setSuperhostOnly(false);
                  setInstantBookOnly(false);
                }}
                className="mt-2 flex items-center gap-2 px-6 py-2.5 bg-dark hover:bg-black text-white font-semibold rounded-xl text-sm transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset filters</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Interactive Map View (30% on desktop, full on mobile if toggled) */}
        <div
          className={`w-full lg:w-[35%] xl:w-[30%] h-[calc(100vh-140px)] sticky top-36 ${
            mobileView === 'list' ? 'hidden lg:block' : 'block h-[calc(100vh-140px)]'
          }`}
        >
          <MapPlaceholder
            properties={displayedProperties}
            highlightedPropertyId={highlightedId}
          />
        </div>
      </div>

      {/* Floating Mobile Toggle Map / List Button */}
      <div className="lg:hidden fixed bottom-18 left-1/2 -translate-x-1/2 z-40">
        <button
          type="button"
          onClick={() => setMobileView(mobileView === 'list' ? 'map' : 'list')}
          className="flex items-center gap-2 px-5 py-3 rounded-full bg-dark hover:bg-black text-white font-bold text-xs shadow-xl transition transform active:scale-95"
        >
          {mobileView === 'list' ? (
            <>
              <span>Show map</span>
              <MapIcon className="w-4 h-4" />
            </>
          ) : (
            <>
              <span>Show list</span>
              <List className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {/* Filter Modal */}
      <FilterModal isOpen={filterModalOpen} onClose={() => setFilterModalOpen(false)} />
    </div>
  );
};
