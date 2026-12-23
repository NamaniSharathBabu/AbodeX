/**
 * StayFinder Concurrency Isolation Benchmark (Naive vs. SERIALIZABLE + GiST)
 * Usage (with PostgreSQL + Express server running on http://localhost:5000):
 *   node scripts/benchmarkConcurrency.mjs
 */

import { performance } from 'perf_hooks';

const API_BASE = process.env.API_BASE || 'http://localhost:5000';
const CONCURRENCY_LEVELS = [10, 50, 100];

async function runWave(propertyId, checkIn, checkOut, count, mode) {
  const t0 = performance.now();
  const promises = Array.from({ length: count }, () =>
    fetch(`${API_BASE}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, checkIn, checkOut, guests: 2, mode }),
    }).then(async (res) => ({ status: res.status, body: await res.json().catch(() => ({})) }))
  );
  const outcomes = await Promise.all(promises);
  const elapsedMs = Number((performance.now() - t0).toFixed(1));
  const succeeded = outcomes.filter((o) => o.status === 201);
  const conflicts = outcomes.filter((o) => o.status === 409);
  const errors = outcomes.filter((o) => o.status >= 500);

  // Clean up created bookings after wave
  for (const ok of succeeded) {
    if (ok.body?.id) {
      await fetch(`${API_BASE}/api/bookings/${ok.body.id}`, { method: 'DELETE' }).catch(() => {});
    }
  }

  return {
    mode,
    concurrentRequests: count,
    bookingsCreated: succeeded.length,
    doubleBookings: Math.max(0, succeeded.length - 1),
    rejected409: conflicts.length,
    serverErrors: errors.length,
    totalMs: elapsedMs,
    throughputRps: Number(((count / elapsedMs) * 1000).toFixed(1)),
  };
}

async function main() {
  const propRes = await fetch(`${API_BASE}/api/properties`);
  const { properties } = await propRes.json();
  if (!properties?.length) {
    console.error('No properties returned from PostgreSQL. Ensure Docker/PostgreSQL is running and seeded.');
    process.exit(1);
  }
  const propertyId = properties[0].id;
  console.log(`Benchmarking property ${propertyId} at ${API_BASE}...\n`);

  const rows = [];
  for (let i = 0; i < CONCURRENCY_LEVELS.length; i++) {
    const n = CONCURRENCY_LEVELS[i];
    const month = String(3 + i).padStart(2, '0');
    rows.push(await runWave(propertyId, `2027-${month}-01`, `2027-${month}-04`, n, 'naive'));
    rows.push(await runWave(propertyId, `2027-${month}-10`, `2027-${month}-13`, n, 'serializable'));
  }
  console.table(rows);
}

main().catch((err) => {
  console.error('Benchmark failed:', err.message);
  process.exit(1);
});
