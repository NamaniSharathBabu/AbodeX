import React, { useState, useMemo, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import {
  Users,
  ThumbsUp,
  ThumbsDown,
  Pin,
  Share2,
  Plus,
  Sparkles,
  Calculator,
  Copy,
  Check,
  MessageSquare,
  Trophy,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useSearch } from '../context/SearchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_COMPARISON_WEIGHTS, geocodeDestination } from '../utils/stayfinderAlgorithms';
import { computeGroupConsensus, calculateExpenseSplit } from '../utils/groupConsensus';

const API_BASE = 'http://localhost:5000';

const DEFAULT_MEMBERS = [
  {
    id: 'm-1',
    name: 'Alex (Budget-Focused)',
    budget: 350,
    nights: 5,
    weights: { price: 50, rating: 15, distance: 10, amenities: 10, capacity: 5, availability: 10 },
  },
  {
    id: 'm-2',
    name: 'Priya (Luxury & Amenities)',
    budget: 700,
    nights: 5,
    weights: { price: 5, rating: 45, distance: 15, amenities: 25, capacity: 5, availability: 5 },
  },
  {
    id: 'm-3',
    name: 'Rohan (Location-First)',
    budget: 500,
    nights: 3,
    weights: { price: 15, rating: 20, distance: 45, amenities: 10, capacity: 5, availability: 5 },
  },
  {
    id: 'm-4',
    name: 'Maya (Group Comfort)',
    budget: 480,
    nights: 4,
    weights: { price: 20, rating: 15, distance: 10, amenities: 15, capacity: 30, availability: 10 },
  },
];

export const TripBoardPage = () => {
  const { code } = useParams();
  const { allProperties } = useSearch();
  const { user, token } = useAuth();
  const { showToast } = useToast();

  const [boardTitle, setBoardTitle] = useState('Summer Friends Getaway 2026');
  const [inviteCode, setInviteCode] = useState(code || 'TRIP-SF2026');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  const [aggregationMode, setAggregationMode] = useState('nash'); // 'utilitarian' | 'nash' | 'least_misery'
  const [members, setMembers] = useState(DEFAULT_MEMBERS);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPreset, setNewMemberPreset] = useState('balanced');
  const [newMemberNights, setNewMemberNights] = useState(4);

  const [shortlistIds, setShortlistIds] = useState(['prop-1', 'prop-12', 'prop-2', 'prop-4']);
  const [selectedAddProp, setSelectedAddProp] = useState('');
  const [votes, setVotes] = useState({
    'prop-1': { up: 3, down: 1 },
    'prop-12': { up: 4, down: 0 },
    'prop-2': { up: 2, down: 1 },
    'prop-4': { up: 1, down: 2 },
  });
  const [comments, setComments] = useState({
    'prop-12': [
      { id: 'c1', author: 'Priya', text: 'Firepit + mineral pool is a great compromise for everyone!', pinned: true },
    ],
    'prop-1': [
      { id: 'c2', author: 'Rohan', text: 'Right on Malibu beach — 0 km from target!', pinned: true },
    ],
  });
  const [commentDrafts, setCommentDrafts] = useState({});

  // Expense split calculator state
  const [splitPropId, setSplitPropId] = useState('prop-12');
  const [splitMode, setSplitMode] = useState('by_nights'); // 'equal' | 'by_nights'
  const [splitNights, setSplitNights] = useState(5);
  const [taxRatePct, setTaxRatePct] = useState(12);

  // Real-time Socket.IO room subscription (syncs votes/comments when backend is live)
  useEffect(() => {
    let socket;
    try {
      socket = io(API_BASE, { transports: ['websocket', 'polling'], reconnectionAttempts: 2 });
      socket.emit('join_trip_board', inviteCode);
      socket.on('trip_board_updated', () => {
        showToast('Trip board updated by a group member!', 'info');
      });
    } catch {
      // Offline fallback works seamlessly
    }
    return () => {
      if (socket) socket.disconnect();
    };
  }, [inviteCode]);

  const shortlistedProperties = useMemo(() => {
    const matched = shortlistIds
      .map((id) => allProperties.find((p) => p.id === id))
      .filter(Boolean);
    return matched.length > 0 ? matched : allProperties.slice(0, 4);
  }, [shortlistIds, allProperties]);

  const targetCoords = useMemo(
    () => geocodeDestination('Malibu', allProperties),
    [allProperties]
  );

  // Social Welfare Consensus Ranking
  const consensusRanked = useMemo(() => {
    return computeGroupConsensus(shortlistedProperties, members, aggregationMode, {
      targetCoords,
      requestedGuests: Math.max(2, members.length),
      selectedAmenities: ['Wifi', 'Kitchen', 'Pool'],
    });
  }, [shortlistedProperties, members, aggregationMode, targetCoords]);

  // Expense Split Calculation
  const splitProp = useMemo(
    () =>
      shortlistedProperties.find((p) => p.id === splitPropId) ||
      consensusRanked[0] ||
      allProperties[0],
    [splitPropId, shortlistedProperties, consensusRanked, allProperties]
  );

  const expenseBreakdown = useMemo(() => {
    if (!splitProp) return null;
    return calculateExpenseSplit({
      nightlyRate: splitProp.price,
      nights: splitNights,
      cleaningFee: splitProp.cleaningFee || 100,
      serviceFee: splitProp.serviceFee || 60,
      taxRate: taxRatePct / 100,
      participants: members.map((m) => ({ id: m.id, name: m.name, nights: m.nights })),
      mode: splitMode,
    });
  }, [splitProp, splitNights, taxRatePct, members, splitMode]);

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/trips/group/${inviteCode}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    showToast(`Copied invite link (${inviteCode})!`, 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoinBoard = async (e) => {
    e.preventDefault();
    if (!joinInput.trim()) return;
    const normalized = joinInput.trim().toUpperCase();
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.post(`${API_BASE}/api/trip-boards/join`, { inviteCode: normalized }, { headers });
    } catch {
      // Allow local preview switching even if PostgreSQL is offline
    }
    setInviteCode(normalized);
    setJoinInput('');
    showToast(`Joined trip board ${normalized}!`, 'success');
  };

  const handleVote = async (propId, dir) => {
    setVotes((prev) => {
      const cur = prev[propId] || { up: 0, down: 0 };
      return {
        ...prev,
        [propId]: {
          up: cur.up + (dir > 0 ? 1 : 0),
          down: cur.down + (dir < 0 ? 1 : 0),
        },
      };
    });
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.post(
        `${API_BASE}/api/trip-boards/${inviteCode}/vote`,
        { itemId: propId, value: dir > 0 ? 1 : -1 },
        { headers }
      );
    } catch {
      // Keep optimistic vote in local preview mode when PostgreSQL is offline
    }
  };

  const handleAddComment = async (propId, pinned = true) => {
    const text = (commentDrafts[propId] || '').trim();
    if (!text) return;
    setComments((prev) => ({
      ...prev,
      [propId]: [
        { id: `c-${Date.now()}`, author: user?.name || 'You', text, pinned },
        ...(prev[propId] || []),
      ],
    }));
    setCommentDrafts((prev) => ({ ...prev, [propId]: '' }));
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.post(
        `${API_BASE}/api/trip-boards/${inviteCode}/comments`,
        { itemId: propId, content: text, pinned },
        { headers }
      );
    } catch {
      // Keep optimistic comment in local preview mode when PostgreSQL is offline
    }
    showToast(pinned ? 'Pinned comment to listing!' : 'Comment added!', 'success');
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const presets = {
      balanced: DEFAULT_COMPARISON_WEIGHTS,
      budget: { price: 50, rating: 15, distance: 10, amenities: 10, capacity: 5, availability: 10 },
      luxury: { price: 5, rating: 45, distance: 15, amenities: 25, capacity: 5, availability: 5 },
      location: { price: 15, rating: 20, distance: 45, amenities: 10, capacity: 5, availability: 5 },
      group: { price: 20, rating: 15, distance: 10, amenities: 15, capacity: 30, availability: 10 },
    };
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: newMemberName.trim(),
        budget: newMemberPreset === 'budget' ? 300 : newMemberPreset === 'luxury' ? 750 : 480,
        nights: Number(newMemberNights) || 4,
        weights: presets[newMemberPreset] || DEFAULT_COMPARISON_WEIGHTS,
      },
    ]);
    setNewMemberName('');
    showToast(`Added ${newMemberName.trim()} to consensus group!`, 'success');
  };

  const handleAddProperty = () => {
    if (!selectedAddProp || shortlistIds.includes(selectedAddProp)) return;
    setShortlistIds((prev) => [...prev, selectedAddProp]);
    setSelectedAddProp('');
  };

  const remainingToAdd = allProperties.filter((p) => !shortlistIds.includes(p.id));

  return (
    <div className="bg-bgLight min-h-screen py-8">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Invite Bar */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-borderLight shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-airbnb/10 text-airbnb text-xs font-bold">
              <Users className="w-3.5 h-3.5" />
              <span>Collaborative Group Trip Board · Consensus Fairness & Split Pay</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-dark">{boardTitle}</h1>
            <p className="text-xs sm:text-sm text-secondary max-w-2xl">
              Shortlist stays together, vote & pin notes in real time, solve preference disagreements with{' '}
              <strong className="text-dark">Utilitarian, Nash Product, or Least-Misery</strong> social-welfare ranking, and split the total bill fairly.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-dark hover:bg-black text-white text-xs font-bold transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>Invite: {inviteCode}</span>
            </button>

            <form onSubmit={handleJoinBoard} className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Enter invite code..."
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-borderLight text-xs font-semibold text-dark w-36"
              />
              <button
                type="submit"
                className="px-3.5 py-2.5 rounded-xl border border-dark text-dark hover:bg-gray-100 text-xs font-bold cursor-pointer"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        {/* Consensus Aggregation Switcher + Group Members */}
        <div className="bg-white rounded-3xl p-6 border border-borderLight shadow-2xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-5 h-5 text-airbnb" />
              <div>
                <h2 className="text-base font-extrabold text-dark">
                  Group Consensus Aggregation Mode ({members.length} Travellers)
                </h2>
                <p className="text-xs text-secondary">
                  Balances competing member weights and reports Jain’s Fairness Index J ∈ [0, 1]
                </p>
              </div>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-borderLight bg-gray-50 p-1 gap-1">
              {[
                { id: 'nash', label: 'Nash Product (Balanced)' },
                { id: 'least_misery', label: 'Least-Misery (Rawlsian)' },
                { id: 'utilitarian', label: 'Utilitarian (Average)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAggregationMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    aggregationMode === m.id
                      ? 'bg-airbnb text-white shadow-xs'
                      : 'text-secondary hover:text-dark'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Member Pills + Add Friend Form */}
          <div className="flex flex-wrap items-center gap-2.5">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-200 text-xs"
              >
                <span className="font-bold text-dark">{m.name}</span>
                <span className="text-secondary">· {m.nights}n · ${m.budget}</span>
                {members.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))}
                    className="text-gray-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMember} className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              placeholder="Add friend's name..."
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-borderLight text-xs font-semibold text-dark"
            />
            <select
              value={newMemberPreset}
              onChange={(e) => setNewMemberPreset(e.target.value)}
              className="px-3 py-2 rounded-xl border border-borderLight text-xs font-semibold text-dark bg-white"
            >
              <option value="balanced">Balanced Priority</option>
              <option value="budget">Budget Priority</option>
              <option value="luxury">Luxury & Amenities</option>
              <option value="location">Location Focus</option>
              <option value="group">Group Capacity</option>
            </select>
            <input
              type="number"
              min="1"
              max="14"
              value={newMemberNights}
              onChange={(e) => setNewMemberNights(e.target.value)}
              className="px-3 py-2 rounded-xl border border-borderLight text-xs font-semibold text-dark w-24"
              title="Nights stayed"
            />
            <button
              type="submit"
              className="flex items-center gap-1 px-4 py-2 rounded-xl bg-dark hover:bg-black text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Member</span>
            </button>

            <div className="ml-auto flex items-center gap-2">
              <select
                value={selectedAddProp}
                onChange={(e) => setSelectedAddProp(e.target.value)}
                className="px-3 py-2 rounded-xl border border-borderLight text-xs font-semibold text-dark bg-white max-w-[210px]"
              >
                <option value="">+ Shortlist property...</option>
                {remainingToAdd.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.city} (${p.price}/n)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddProperty}
                disabled={!selectedAddProp}
                className="px-3.5 py-2 rounded-xl bg-airbnb text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Add Stay
              </button>
            </div>
          </form>
        </div>

        {/* Consensus Ranked Shortlist Cards (with Voting, Pinned Comments & Per-Member Satisfaction) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {consensusRanked.map((prop, idx) => {
            const c = prop.consensus;
            const v = votes[prop.id] || { up: 0, down: 0 };
            const propComments = comments[prop.id] || [];
            const isTop = idx === 0;

            return (
              <div
                key={prop.id}
                className={`bg-white rounded-3xl overflow-hidden border p-5 space-y-4 ${
                  isTop ? 'border-airbnb ring-2 ring-airbnb/25 shadow-lg' : 'border-borderLight shadow-2xs'
                }`}
              >
                <div className="flex gap-4">
                  <img
                    src={prop.images?.[0]}
                    alt={prop.title}
                    className="w-28 h-24 rounded-2xl object-cover shrink-0 bg-gray-100"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isTop ? 'bg-airbnb text-white' : 'bg-dark text-white'
                        }`}
                      >
                        {isTop && <Trophy className="w-3 h-3" />}
                        <span>#{idx + 1} Consensus ({c.groupScorePercent}%)</span>
                      </span>
                      <span className="text-xs font-extrabold text-dark">${prop.price}/n</span>
                    </div>
                    <Link
                      to={`/rooms/${prop.id}`}
                      className="block font-bold text-sm text-dark hover:underline truncate"
                    >
                      {prop.title}
                    </Link>
                    <p className="text-xs text-secondary">
                      {prop.city}, {prop.country} · {prop.guests} guests · {prop.rating}★
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700">
                        Jain Fairness: {c.jainsFairness}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-dark">
                        Max Regret: {(c.maxRegret * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Per-Member Satisfaction Bars */}
                <div className="space-y-1.5 bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                  <div className="text-[11px] font-bold text-secondary">
                    Individual Member Satisfaction
                  </div>
                  {c.perMember.map((ms) => (
                    <div key={ms.memberId} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold text-dark">{ms.name}</span>
                        <span className="font-mono font-bold text-airbnb">{ms.scorePercent}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-airbnb rounded-full"
                          style={{ width: `${ms.scorePercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Voting + Select for Split Calculator */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVote(prop.id, 1)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{v.up}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(prop.id, -1)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>{v.down}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSplitPropId(prop.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      splitProp?.id === prop.id
                        ? 'bg-dark text-white'
                        : 'bg-gray-100 hover:bg-gray-200 text-dark'
                    }`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Split Bill</span>
                  </button>
                </div>

                {/* Pinned Comments */}
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  {propComments.map((cm) => (
                    <div
                      key={cm.id}
                      className="flex items-start gap-2 text-xs bg-amber-50/70 border border-amber-200/70 px-3 py-2 rounded-xl"
                    >
                      <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-dark">{cm.author}: </strong>
                        <span className="text-secondary">{cm.text}</span>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Pin a group note..."
                      value={commentDrafts[prop.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [prop.id]: e.target.value }))
                      }
                      className="flex-1 px-3 py-1.5 rounded-xl border border-borderLight text-xs text-dark"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddComment(prop.id, true)}
                      className="px-3 py-1.5 rounded-xl bg-dark text-white text-xs font-bold cursor-pointer"
                    >
                      Pin
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Expense Split Calculator */}
        {expenseBreakdown && splitProp && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-borderLight shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2.5">
                <Calculator className="w-5 h-5 text-airbnb" />
                <div>
                  <h2 className="text-lg font-extrabold text-dark">
                    Group Expense Split Calculator — {splitProp.city}
                  </h2>
                  <p className="text-xs text-secondary">
                    Splits nightly rate + cleaning fee + service fee + {taxRatePct}% tax fairly across all travellers
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-xl border border-borderLight bg-gray-50 p-1">
                  <button
                    type="button"
                    onClick={() => setSplitMode('equal')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      splitMode === 'equal' ? 'bg-dark text-white' : 'text-secondary'
                    }`}
                  >
                    Equal Split
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode('by_nights')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      splitMode === 'by_nights' ? 'bg-airbnb text-white' : 'text-secondary'
                    }`}
                  >
                    By Nights Stayed
                  </button>
                </div>

                <label className="text-xs font-bold text-dark flex items-center gap-1.5">
                  <span>Nights:</span>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={splitNights}
                    onChange={(e) => setSplitNights(Math.max(1, Number(e.target.value)))}
                    className="w-16 px-2 py-1.5 rounded-xl border border-borderLight text-xs font-bold"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-secondary">
                    ${expenseBreakdown.nightlyRate} × {expenseBreakdown.nights} nights
                  </span>
                  <span className="font-bold text-dark">${expenseBreakdown.accommodationTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Cleaning fee</span>
                  <span className="font-bold text-dark">${expenseBreakdown.cleaningFee}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Service fee</span>
                  <span className="font-bold text-dark">${expenseBreakdown.serviceFee}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Taxes ({taxRatePct}%)</span>
                  <span className="font-bold text-dark">${expenseBreakdown.taxes.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-gray-200 text-sm font-extrabold text-dark">
                  <span>Grand Total</span>
                  <span className="text-airbnb">${expenseBreakdown.grandTotal.toLocaleString()}</span>
                </div>
              </div>

              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {expenseBreakdown.shares.map((sh) => (
                  <div
                    key={sh.id}
                    className="p-4 rounded-2xl border border-borderLight flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-sm text-dark">{sh.name}</div>
                      <div className="text-[11px] text-secondary">
                        {sh.nights} nights · {sh.ratioPct}% share
                      </div>
                    </div>
                    <div className="text-lg font-extrabold text-dark">
                      ${sh.amount.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
