// Vercel serverless proxy — SEC EDGAR Form 4 data
// Endpoints:
//   ?type=recent&days=7     → recent insider purchases
//   ?type=company&q=AAPL    → filings for a company/ticker
//   ?type=filing&cik=X&accession=X&filename=X  → single XML parsed

const EDGAR_EFTS = 'https://efts.sec.gov/LATEST/search-index';
const EDGAR_ARCHIVES = 'https://www.sec.gov/Archives/edgar/data';
const USER_AGENT = 'PricedIn/1.0 contact@pricedin.com';

function extractTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}>([^<]+)<\/${tag}>`));
  return m ? m[1].trim() : null;
}

function extractValueTag(xml, tag) {
  const re = new RegExp(`<${tag}[\\s\\S]*?<value>([^<]+)<\\/value>`);
  const m = xml.match(re);
  return m ? m[1].trim() : null;
}

function extractTransactionBlocks(xml) {
  const blocks = [];
  const re = /<nonDerivativeTransaction>([\s\S]*?)<\/nonDerivativeTransaction>/g;
  let m;
  while ((m = re.exec(xml)) !== null) blocks.push(m[1]);
  return blocks;
}

function parseTransaction(block) {
  return {
    securityTitle: extractValueTag(block, 'securityTitle') || '',
    date: extractValueTag(block, 'transactionDate') || '',
    code: extractTag(block, 'transactionCode') || '',
    acquiredDisposed: extractValueTag(block, 'transactionAcquiredDisposedCode') || '',
    shares: parseFloat(extractValueTag(block, 'transactionShares') || '0') || 0,
    pricePerShare: parseFloat(extractValueTag(block, 'transactionPricePerShare') || '0') || 0,
    sharesAfter: parseFloat(extractValueTag(block, 'sharesOwnedFollowingTransaction') || '0') || 0,
    ownership: extractValueTag(block, 'directOrIndirectOwnership') || 'D',
  };
}

function categorizeTransaction(tx) {
  if (tx.code === 'P') return 'purchase';
  if (tx.code === 'S') return 'sale';
  if (tx.code === 'A') return 'award';
  if (tx.code === 'F') return 'tax';
  if (tx.code === 'M') return 'exercise';
  return 'other';
}

function parseForm4(xml, meta = {}) {
  const issuerName = extractTag(xml, 'issuerName') || '';
  const ticker = extractTag(xml, 'issuerTradingSymbol') || '';
  const insiderName = extractTag(xml, 'rptOwnerName') || '';
  const officerTitle = extractTag(xml, 'officerTitle') || '';
  const isDirector = ['true','1'].includes(extractTag(xml, 'isDirector') || '');
  const isOfficer = ['true','1'].includes(extractTag(xml, 'isOfficer') || '');
  const isTenPct = ['true','1'].includes(extractTag(xml, 'isTenPercentOwner') || '');

  const txBlocks = extractTransactionBlocks(xml);
  const transactions = txBlocks.map(block => {
    const tx = parseTransaction(block);
    return { ...tx, category: categorizeTransaction(tx), value: tx.shares * tx.pricePerShare };
  });

  const netPurchaseValue = transactions
    .filter(t => t.category === 'purchase')
    .reduce((s, t) => s + t.value, 0);

  return {
    id: meta.id || '',
    filingDate: meta.filingDate || '',
    filingUrl: meta.filingUrl || '',
    issuerName,
    ticker,
    insiderName,
    relationship: { isDirector, isOfficer, isTenPct, officerTitle },
    transactions,
    netPurchaseValue,
  };
}

function buildFilingUrl(reporterCik, accession, filename) {
  const cik = String(reporterCik).replace(/^0+/, '');
  const acc = accession.replace(/-/g, '');
  return `${EDGAR_ARCHIVES}/${cik}/${acc}/${filename}`;
}

async function fetchXml(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/xml' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchAndParseFilings(hits) {
  // Fetch all XMLs concurrently — keep hits small (≤12) to stay within Vercel 10s limit
  const settled = await Promise.allSettled(
    hits.map(async hit => {
      const [accession, filename] = hit._id.split(':');
      const reporterCik = (hit._source.ciks || [])[0] || '';
      if (!filename || !reporterCik) return null;
      const filingUrl = buildFilingUrl(reporterCik, accession, filename);
      const xml = await fetchXml(filingUrl);
      const filingDate = hit._source.period_ending || hit._source.file_date || '';
      return parseForm4(xml, { id: accession, filingDate, filingUrl });
    })
  );
  return settled
    .filter(s => s.status === 'fulfilled' && s.value)
    .map(s => s.value);
}

function dateRangeForDays(days) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);
  return {
    startdt: start.toISOString().slice(0, 10),
    enddt: end.toISOString().slice(0, 10),
  };
}

export default async function handler(req, res) {
  const { type = 'recent', days = '7', q = '' } = req.query;

  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (type === 'recent') {
      const { startdt, enddt } = dateRangeForDays(parseInt(days, 10) || 7);
      const searchUrl = `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=12`;
      const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': USER_AGENT } });
      if (!searchRes.ok) throw new Error(`EDGAR search failed: ${searchRes.status}`);
      const searchData = await searchRes.json();
      const hits = searchData.hits?.hits || [];

      const filings = await fetchAndParseFilings(hits, 10);
      const withPurchases = filings.filter(f => f.transactions.some(t => t.category === 'purchase'));
      withPurchases.sort((a, b) => b.netPurchaseValue - a.netPurchaseValue);

      // Compute stats
      const allTx = filings.flatMap(f => f.transactions);
      const buyTx = allTx.filter(t => t.category === 'purchase');
      const sellTx = allTx.filter(t => t.category === 'sale');
      const totalBuyValue = buyTx.reduce((s, t) => s + t.value, 0);
      const totalSellValue = sellTx.reduce((s, t) => s + t.value, 0);

      // Cluster buying
      const byTicker = {};
      for (const f of withPurchases) {
        if (!f.ticker) continue;
        if (!byTicker[f.ticker]) byTicker[f.ticker] = [];
        byTicker[f.ticker].push(f.insiderName);
      }
      const clusters = Object.entries(byTicker)
        .filter(([, names]) => names.length >= 2)
        .map(([ticker, names]) => ({ ticker, insiders: names, count: names.length }))
        .sort((a, b) => b.count - a.count);

      res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=300');
      return res.json({
        filings: withPurchases,
        stats: {
          totalFilings: filings.length,
          totalBuys: buyTx.length,
          totalSells: sellTx.length,
          totalBuyValue,
          totalSellValue,
          buySellRatio: totalSellValue > 0 ? totalBuyValue / totalSellValue : null,
          startdt,
          enddt,
        },
        clusters,
      });
    }

    if (type === 'company') {
      if (!q) return res.status(400).json({ error: 'q param required for company search' });
      const { startdt, enddt } = dateRangeForDays(30);
      const searchUrl = `${EDGAR_EFTS}?q=${encodeURIComponent(`"${q}"`)}&forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=12`;
      const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': USER_AGENT } });
      if (!searchRes.ok) throw new Error(`EDGAR search failed: ${searchRes.status}`);
      const searchData = await searchRes.json();
      const hits = searchData.hits?.hits || [];

      const filings = await fetchAndParseFilings(hits, 10);
      // Filter to only filings where ticker or issuerName matches query
      const qUpper = q.toUpperCase();
      const filtered = filings.filter(f =>
        f.ticker.toUpperCase().includes(qUpper) ||
        f.issuerName.toUpperCase().includes(q.toUpperCase())
      );
      filtered.sort((a, b) => new Date(b.filingDate) - new Date(a.filingDate));

      res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=600');
      return res.json({ filings: filtered, total: filtered.length });
    }

    return res.status(400).json({ error: `Unknown type: ${type}` });
  } catch (err) {
    console.error('EDGAR API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
