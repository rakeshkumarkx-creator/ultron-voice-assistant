import { db } from '../db.js';
import { getSetting } from './settings.js';

const DEMO_SNAPSHOTS = {
  SPY: { label: 'S&P 500 ETF', price: 598.42, prevClose: 594.10, preMarket: 600.18, volume: 42150000, catalyst: 'Tech futures leading breadth higher ahead of CPI print' },
  QQQ: { label: 'Nasdaq 100 ETF', price: 514.85, prevClose: 509.20, preMarket: 517.44, volume: 33800000, catalyst: 'AI infrastructure & cloud momentum lifting Nasdaq futures' },
  NVDA: { label: 'NVIDIA Corp', price: 146.90, prevClose: 142.30, preMarket: 149.65, volume: 58400000, catalyst: 'Hyperscaler capex guidance & Blackwell rack ramp commentary' },
  AAPL: { label: 'Apple Inc', price: 237.15, prevClose: 235.80, preMarket: 238.05, volume: 29100000, catalyst: 'Steady services margin expansion and supply-chain check' },
  MSFT: { label: 'Microsoft Corp', price: 438.60, prevClose: 434.15, preMarket: 440.90, volume: 18500000, catalyst: 'Azure AI inference workload acceleration noted by analysts' },
  TSLA: { label: 'Tesla Inc', price: 342.10, prevClose: 348.50, preMarket: 339.75, volume: 61200000, catalyst: 'Pre-market consolidation after multi-day momentum run' },
  AMZN: { label: 'Amazon.com', price: 215.40, prevClose: 212.90, preMarket: 216.80, volume: 24900000, catalyst: 'AWS custom silicon adoption and retail fulfillment efficiency' },
  'BTC-USD': { label: 'Bitcoin USD', price: 96420.0, prevClose: 94850.0, preMarket: 96890.0, volume: 38200000000, catalyst: 'Spot ETF net inflows holding strong into US open' },
};

export function getWatchlist() {
  return db.prepare('SELECT symbol, label, added_at FROM watchlist ORDER BY added_at ASC').all();
}

export function addToWatchlist(symbol, label = '') {
  const sym = symbol.trim().toUpperCase();
  if (!sym) throw new Error('Ticker symbol is required');
  const now = new Date().toISOString();
  db.prepare('INSERT OR REPLACE INTO watchlist (symbol, label, added_at) VALUES (?, ?, ?)').run(
    sym,
    label.trim() || DEMO_SNAPSHOTS[sym]?.label || sym,
    now
  );
  return getWatchlist();
}

export function removeFromWatchlist(symbol) {
  db.prepare('DELETE FROM watchlist WHERE symbol = ?').run(symbol.trim().toUpperCase());
  return getWatchlist();
}

async function fetchYahooQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d&includePrePost=true`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ULTRON-Assistant/1.0)',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  if (!result?.meta) throw new Error('Missing chart meta');

  const meta = result.meta;
  const closes = result.indicators?.quote?.[0]?.close?.filter((v) => typeof v === 'number') || [];
  const price = Number(meta.regularMarketPrice ?? closes[closes.length - 1] ?? 0);
  const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? closes[closes.length - 2] ?? price);
  const preMarketPrice = Number(meta.preMarketPrice ?? meta.postMarketPrice ?? price);
  const changePct = prevClose ? ((price - prevClose) / prevClose) * 100 : 0;
  const preMarketGapPct = prevClose ? ((preMarketPrice - prevClose) / prevClose) * 100 : changePct;

  return {
    symbol: meta.symbol || symbol,
    label: meta.shortName || meta.longName || symbol,
    price: Number(price.toFixed(2)),
    prevClose: Number(prevClose.toFixed(2)),
    preMarketPrice: Number(preMarketPrice.toFixed(2)),
    changePct: Number(changePct.toFixed(2)),
    preMarketGapPct: Number(preMarketGapPct.toFixed(2)),
    volume: meta.regularMarketVolume || 0,
    marketState: meta.marketState || 'PRE',
    sparkline: closes.map((n) => Number(n.toFixed(2))),
    source: 'LIVE',
  };
}

async function fetchFinnhubQuote(symbol, apiKey) {
  const cleanSym = symbol.replace('-USD', '');
  const res = await fetch(
    `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(cleanSym)}&token=${encodeURIComponent(apiKey)}`,
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
  const q = await res.json();
  if (!q || !q.c) throw new Error('Empty Finnhub quote');
  return {
    symbol,
    label: symbol,
    price: Number(q.c.toFixed(2)),
    prevClose: Number((q.pc || q.c).toFixed(2)),
    preMarketPrice: Number(q.c.toFixed(2)),
    changePct: Number((q.dp || 0).toFixed(2)),
    preMarketGapPct: Number((q.dp || 0).toFixed(2)),
    volume: 0,
    marketState: 'LIVE',
    sparkline: [q.pc || q.c, q.l || q.c, q.h || q.c, q.c].map((n) => Number(n.toFixed(2))),
    source: 'LIVE',
  };
}

function buildFallbackQuote(symbol, label) {
  const base = DEMO_SNAPSHOTS[symbol] || {
    label: label || symbol,
    price: 124.5,
    prevClose: 122.8,
    preMarket: 125.4,
    volume: 4500000,
    catalyst: 'Simulated pre-market telemetry (live feed unreachable)',
  };
  const changePct = ((base.price - base.prevClose) / base.prevClose) * 100;
  const preMarketGapPct = ((base.preMarket - base.prevClose) / base.prevClose) * 100;
  return {
    symbol,
    label: label || base.label,
    price: base.price,
    prevClose: base.prevClose,
    preMarketPrice: base.preMarket,
    changePct: Number(changePct.toFixed(2)),
    preMarketGapPct: Number(preMarketGapPct.toFixed(2)),
    volume: base.volume,
    marketState: 'PRE_DEMO',
    sparkline: [
      Number((base.prevClose * 0.985).toFixed(2)),
      Number((base.prevClose * 0.992).toFixed(2)),
      Number((base.prevClose * 0.997).toFixed(2)),
      base.prevClose,
      base.preMarket,
    ],
    catalyst: base.catalyst,
    source: 'DEMO',
  };
}

export async function getPreMarketReport(requestedSymbols) {
  const watchlist = getWatchlist();
  const symbols =
    Array.isArray(requestedSymbols) && requestedSymbols.length
      ? requestedSymbols.map((s) => s.trim().toUpperCase())
      : watchlist.map((w) => w.symbol);

  const labelMap = Object.fromEntries(watchlist.map((w) => [w.symbol, w.label]));
  const finnhubKey = getSetting('FINNHUB_API_KEY', '');

  const quotes = await Promise.all(
    symbols.map(async (sym) => {
      try {
        const yq = await fetchYahooQuote(sym);
        return { ...yq, label: labelMap[sym] || yq.label };
      } catch {
        if (finnhubKey) {
          try {
            const fq = await fetchFinnhubQuote(sym, finnhubKey);
            return { ...fq, label: labelMap[sym] || fq.label };
          } catch {
            // fall through to demo
          }
        }
        return buildFallbackQuote(sym, labelMap[sym]);
      }
    })
  );

  const liveCount = quotes.filter((q) => q.source === 'LIVE').length;
  const sortedByGap = [...quotes].sort((a, b) => Math.abs(b.preMarketGapPct) - Math.abs(a.preMarketGapPct));
  const gainers = quotes.filter((q) => q.preMarketGapPct > 0).sort((a, b) => b.preMarketGapPct - a.preMarketGapPct);
  const losers = quotes.filter((q) => q.preMarketGapPct < 0).sort((a, b) => a.preMarketGapPct - b.preMarketGapPct);

  const spy = quotes.find((q) => q.symbol === 'SPY');
  const qqq = quotes.find((q) => q.symbol === 'QQQ');
  const marketTone =
    (spy?.preMarketGapPct || 0) + (qqq?.preMarketGapPct || 0) >= 0.4
      ? 'RISK-ON / BULLISH BIAS'
      : (spy?.preMarketGapPct || 0) + (qqq?.preMarketGapPct || 0) <= -0.4
        ? 'RISK-OFF / DEFENSIVE'
        : 'BALANCED / RANGE-BOUND';

  return {
    generatedAt: new Date().toISOString(),
    dataMode: liveCount === quotes.length ? 'LIVE' : liveCount > 0 ? 'MIXED' : 'DEMO',
    marketTone,
    topMover: sortedByGap[0] || null,
    gainers: gainers.slice(0, 3),
    losers: losers.slice(0, 3),
    quotes,
  };
}
