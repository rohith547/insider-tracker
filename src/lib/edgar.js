// SEC EDGAR Form 4 data transforms and parsers

/** Extract first match of a simple XML tag */
export function extractTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}>([^<]+)<\/${tag}>`));
  return m ? m[1].trim() : null;
}

/** Extract <value> inside a parent tag */
export function extractValueTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>[\\s\\S]*?<value>([^<]+)<\\/value>`, ''));
  return m ? m[1].trim() : null;
}

/** Extract all <nonDerivativeTransaction> blocks */
export function extractTransactionBlocks(xml) {
  const blocks = [];
  const re = /<nonDerivativeTransaction>([\s\S]*?)<\/nonDerivativeTransaction>/g;
  let m;
  while ((m = re.exec(xml)) !== null) blocks.push(m[1]);
  return blocks;
}

/** Parse a single <nonDerivativeTransaction> block */
export function parseTransaction(block) {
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

/** Parse a full Form 4 XML string into a filing object */
export function parseForm4(xml, meta = {}) {
  const issuerName = extractTag(xml, 'issuerName') || '';
  const ticker = extractTag(xml, 'issuerTradingSymbol') || '';
  const companyCik = extractTag(xml, 'issuerCik') || '';
  const insiderName = extractTag(xml, 'rptOwnerName') || '';
  const insiderCik = extractTag(xml, 'rptOwnerCik') || '';
  const officerTitle = extractTag(xml, 'officerTitle') || '';
  const isDirector = extractTag(xml, 'isDirector') === 'true' || extractTag(xml, 'isDirector') === '1';
  const isOfficer = extractTag(xml, 'isOfficer') === 'true' || extractTag(xml, 'isOfficer') === '1';
  const isTenPct = extractTag(xml, 'isTenPercentOwner') === 'true' || extractTag(xml, 'isTenPercentOwner') === '1';

  const txBlocks = extractTransactionBlocks(xml);
  const transactions = txBlocks.map(block => {
    const tx = parseTransaction(block);
    return { ...tx, category: categorizeTransaction(tx), value: tx.shares * tx.pricePerShare };
  });

  return {
    id: meta.id || '',
    filingDate: meta.filingDate || '',
    filingUrl: meta.filingUrl || '',
    companyCik: companyCik.replace(/^0+/, ''),
    insiderCik: insiderCik.replace(/^0+/, ''),
    issuerName,
    ticker,
    insiderName,
    relationship: { isDirector, isOfficer, isTenPct, officerTitle },
    transactions,
  };
}

/** Classify transaction: purchase/sale/award/other */
export function categorizeTransaction(tx) {
  if (tx.code === 'P') return 'purchase';
  if (tx.code === 'S') return 'sale';
  if (tx.code === 'A') return 'award';
  if (tx.code === 'F') return 'tax';
  if (tx.code === 'M') return 'exercise';
  return 'other';
}

/** Get human-readable role label */
export function getRole(relationship) {
  if (!relationship) return 'Insider';
  const { isDirector, isOfficer, isTenPct, officerTitle } = relationship;
  if (isOfficer && officerTitle) return officerTitle;
  if (isOfficer) return 'Officer';
  if (isDirector) return 'Director';
  if (isTenPct) return '10% Owner';
  return 'Insider';
}

/** Format dollar value */
export function formatValue(v) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

/** Format share count */
export function formatShares(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

/** Build filing URL from EDGAR accession + reporter CIK */
export function buildFilingUrl(reporterCik, accession, filename) {
  const cik = String(reporterCik).replace(/^0+/, '');
  const acc = accession.replace(/-/g, '');
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${acc}/${filename}`;
}

/** Parse EDGAR _id into parts */
export function parseEdgarId(id) {
  const [accession, filename] = id.split(':');
  return { accession, filename };
}

/** Detect cluster buying: tickers with 2+ insiders buying within same filings set */
export function detectClusterBuying(filings) {
  const byTicker = {};
  for (const f of filings) {
    const purchases = f.transactions.filter(t => t.code === 'P' && t.acquiredDisposed === 'A');
    if (purchases.length === 0) continue;
    if (!byTicker[f.ticker]) byTicker[f.ticker] = [];
    byTicker[f.ticker].push({ insiderName: f.insiderName, issuerName: f.issuerName, filingDate: f.filingDate });
  }
  return Object.entries(byTicker)
    .filter(([, insiders]) => insiders.length >= 2)
    .map(([ticker, insiders]) => ({ ticker, insiders, count: insiders.length }))
    .sort((a, b) => b.count - a.count);
}

/** Enrich filing: attach per-transaction value, category */
export function enrichFiling(filing) {
  const transactions = filing.transactions.map(tx => ({
    ...tx,
    category: categorizeTransaction(tx),
    value: tx.shares * tx.pricePerShare,
  }));
  const netPurchaseValue = transactions
    .filter(t => t.category === 'purchase')
    .reduce((s, t) => s + t.value, 0);
  return { ...filing, transactions, netPurchaseValue };
}

/** Sort filings by top purchase value */
export function sortByPurchaseValue(filings) {
  return [...filings].sort((a, b) => b.netPurchaseValue - a.netPurchaseValue);
}

/** Compute summary stats for a set of enriched filings */
export function calcStats(filings) {
  const purchases = filings.flatMap(f => f.transactions.filter(t => t.category === 'purchase'));
  const sales = filings.flatMap(f => f.transactions.filter(t => t.category === 'sale'));
  const totalBuyValue = purchases.reduce((s, t) => s + t.value, 0);
  const totalSellValue = sales.reduce((s, t) => s + t.value, 0);
  const ratio = totalSellValue > 0 ? totalBuyValue / totalSellValue : null;
  return {
    totalFilings: filings.length,
    totalBuys: purchases.length,
    totalSells: sales.length,
    totalBuyValue,
    totalSellValue,
    buySellRatio: ratio,
  };
}
