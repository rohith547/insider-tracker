// Unit tests for src/lib/edgar.js
import {
  extractTag, extractValueTag, extractTransactionBlocks, parseTransaction,
  parseForm4, categorizeTransaction, getRole, formatValue, formatShares,
  buildFilingUrl, parseEdgarId, detectClusterBuying, enrichFiling, calcStats,
} from '../src/lib/edgar.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (e) {
    console.error(`  ❌ ${name}: ${e.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b, msg) {
  if (a !== b) throw new Error(msg || `Expected ${JSON.stringify(b)} but got ${JSON.stringify(a)}`);
}

function assertClose(a, b, tolerance = 0.01, msg) {
  if (Math.abs(a - b) > tolerance) throw new Error(msg || `Expected ~${b} but got ${a}`);
}

// Sample XML
const SAMPLE_XML = `<?xml version="1.0"?>
<ownershipDocument>
  <issuerCik>0001792789</issuerCik>
  <issuerName>DoorDash, Inc.</issuerName>
  <issuerTradingSymbol>DASH</issuerTradingSymbol>
  <rptOwnerCik>0001832614</rptOwnerCik>
  <rptOwnerName>Tang Stanley</rptOwnerName>
  <isDirector>true</isDirector>
  <isOfficer>false</isOfficer>
  <isTenPercentOwner>false</isTenPercentOwner>
  <officerTitle></officerTitle>
  <nonDerivativeTransaction>
    <securityTitle><value>Class A Common Stock</value></securityTitle>
    <transactionDate><value>2026-03-04</value></transactionDate>
    <transactionCoding>
      <transactionCode>P</transactionCode>
    </transactionCoding>
    <transactionAmounts>
      <transactionShares><value>1000</value></transactionShares>
      <transactionPricePerShare><value>174.046</value></transactionPricePerShare>
      <transactionAcquiredDisposedCode><value>A</value></transactionAcquiredDisposedCode>
    </transactionAmounts>
    <postTransactionAmounts>
      <sharesOwnedFollowingTransaction><value>23447</value></sharesOwnedFollowingTransaction>
    </postTransactionAmounts>
    <ownershipNature>
      <directOrIndirectOwnership><value>D</value></directOrIndirectOwnership>
    </ownershipNature>
  </nonDerivativeTransaction>
  <nonDerivativeTransaction>
    <securityTitle><value>Class A Common Stock</value></securityTitle>
    <transactionDate><value>2026-03-04</value></transactionDate>
    <transactionCoding>
      <transactionCode>S</transactionCode>
    </transactionCoding>
    <transactionAmounts>
      <transactionShares><value>200</value></transactionShares>
      <transactionPricePerShare><value>174.046</value></transactionPricePerShare>
      <transactionAcquiredDisposedCode><value>D</value></transactionAcquiredDisposedCode>
    </transactionAmounts>
    <postTransactionAmounts>
      <sharesOwnedFollowingTransaction><value>22447</value></sharesOwnedFollowingTransaction>
    </postTransactionAmounts>
    <ownershipNature>
      <directOrIndirectOwnership><value>D</value></directOrIndirectOwnership>
    </ownershipNature>
  </nonDerivativeTransaction>
</ownershipDocument>`;

console.log('\n=== XML Parsing Tests ===');

test('extractTag finds simple tag', () => {
  assertEqual(extractTag(SAMPLE_XML, 'issuerName'), 'DoorDash, Inc.');
});

test('extractTag finds trading symbol', () => {
  assertEqual(extractTag(SAMPLE_XML, 'issuerTradingSymbol'), 'DASH');
});

test('extractTag returns null for missing tag', () => {
  assertEqual(extractTag(SAMPLE_XML, 'nonexistent'), null);
});

test('extractValueTag finds value inside tag', () => {
  const xml = '<transactionDate><value>2026-03-04</value></transactionDate>';
  assertEqual(extractValueTag(xml, 'transactionDate'), '2026-03-04');
});

test('extractTransactionBlocks finds 2 transactions', () => {
  const blocks = extractTransactionBlocks(SAMPLE_XML);
  assertEqual(blocks.length, 2);
});

test('parseTransaction - purchase', () => {
  const blocks = extractTransactionBlocks(SAMPLE_XML);
  const tx = parseTransaction(blocks[0]);
  assertEqual(tx.code, 'P');
  assertEqual(tx.shares, 1000);
  assertClose(tx.pricePerShare, 174.046);
  assertEqual(tx.acquiredDisposed, 'A');
});

test('parseTransaction - sale', () => {
  const blocks = extractTransactionBlocks(SAMPLE_XML);
  const tx = parseTransaction(blocks[1]);
  assertEqual(tx.code, 'S');
  assertEqual(tx.shares, 200);
  assertEqual(tx.acquiredDisposed, 'D');
});

console.log('\n=== parseForm4 Tests ===');

test('parseForm4 extracts issuer info', () => {
  const f = parseForm4(SAMPLE_XML, { id: 'test-001', filingDate: '2026-03-06' });
  assertEqual(f.issuerName, 'DoorDash, Inc.');
  assertEqual(f.ticker, 'DASH');
});

test('parseForm4 extracts insider info', () => {
  const f = parseForm4(SAMPLE_XML);
  assertEqual(f.insiderName, 'Tang Stanley');
  assert(f.relationship.isDirector, 'should be director');
  assert(!f.relationship.isOfficer, 'should not be officer');
});

test('parseForm4 has 2 transactions', () => {
  const f = parseForm4(SAMPLE_XML);
  assertEqual(f.transactions.length, 2);
});

test('parseForm4 enriches with categories', () => {
  const f = parseForm4(SAMPLE_XML);
  assertEqual(f.transactions[0].category, 'purchase');
  assertEqual(f.transactions[1].category, 'sale');
});

test('parseForm4 computes netPurchaseValue', () => {
  const f = parseForm4(SAMPLE_XML);
  assertClose(f.netPurchaseValue, 174046, 1, 'purchase value mismatch');
});

console.log('\n=== categorizeTransaction Tests ===');

test('categorize P → purchase', () => assertEqual(categorizeTransaction({ code: 'P' }), 'purchase'));
test('categorize S → sale', () => assertEqual(categorizeTransaction({ code: 'S' }), 'sale'));
test('categorize A → award', () => assertEqual(categorizeTransaction({ code: 'A' }), 'award'));
test('categorize F → tax', () => assertEqual(categorizeTransaction({ code: 'F' }), 'tax'));
test('categorize M → exercise', () => assertEqual(categorizeTransaction({ code: 'M' }), 'exercise'));
test('categorize unknown → other', () => assertEqual(categorizeTransaction({ code: 'X' }), 'other'));

console.log('\n=== getRole Tests ===');

test('getRole with officer title', () => {
  assertEqual(getRole({ isOfficer: true, officerTitle: 'CEO' }), 'CEO');
});

test('getRole director', () => {
  assertEqual(getRole({ isDirector: true, isOfficer: false, officerTitle: '' }), 'Director');
});

test('getRole 10% owner', () => {
  assertEqual(getRole({ isDirector: false, isOfficer: false, isTenPct: true, officerTitle: '' }), '10% Owner');
});

test('getRole fallback', () => {
  assertEqual(getRole({}), 'Insider');
});

test('getRole null', () => {
  assertEqual(getRole(null), 'Insider');
});

console.log('\n=== Formatting Tests ===');

test('formatValue millions', () => assertEqual(formatValue(1_500_000), '$1.5M'));
test('formatValue thousands', () => assertEqual(formatValue(250_000), '$250.0K'));
test('formatValue billions', () => assertEqual(formatValue(2_000_000_000), '$2.0B'));
test('formatValue small', () => assertEqual(formatValue(500), '$500'));
test('formatValue null → —', () => assertEqual(formatValue(null), '—'));
test('formatValue NaN → —', () => assertEqual(formatValue(NaN), '—'));

test('formatShares millions', () => assertEqual(formatShares(1_500_000), '1.5M'));
test('formatShares thousands', () => assertEqual(formatShares(5000), '5.0K'));
test('formatShares zero', () => assertEqual(formatShares(0), '0'));

console.log('\n=== buildFilingUrl Tests ===');

test('buildFilingUrl strips leading zeros', () => {
  const url = buildFilingUrl('0001832614', '0001832614-26-000009', 'form4.xml');
  assert(url.includes('/1832614/'), 'should strip leading zeros');
  assert(url.includes('000183261426000009'), 'should remove dashes from accession');
  assert(url.endsWith('form4.xml'), 'should end with filename');
});

test('parseEdgarId splits correctly', () => {
  const { accession, filename } = parseEdgarId('0001832614-26-000009:form4.xml');
  assertEqual(accession, '0001832614-26-000009');
  assertEqual(filename, 'form4.xml');
});

console.log('\n=== detectClusterBuying Tests ===');

test('detectClusterBuying finds clusters of 2+', () => {
  const filings = [
    { ticker: 'AAPL', insiderName: 'Tim Cook', issuerName: 'Apple', filingDate: '2026-03-01',
      transactions: [{ code: 'P', acquiredDisposed: 'A', value: 500000 }] },
    { ticker: 'AAPL', insiderName: 'Luca Maestri', issuerName: 'Apple', filingDate: '2026-03-02',
      transactions: [{ code: 'P', acquiredDisposed: 'A', value: 300000 }] },
    { ticker: 'MSFT', insiderName: 'Satya Nadella', issuerName: 'Microsoft', filingDate: '2026-03-01',
      transactions: [{ code: 'P', acquiredDisposed: 'A', value: 1000000 }] },
  ];
  const clusters = detectClusterBuying(filings);
  assertEqual(clusters.length, 1);
  assertEqual(clusters[0].ticker, 'AAPL');
  assertEqual(clusters[0].count, 2);
});

test('detectClusterBuying ignores sales', () => {
  const filings = [
    { ticker: 'TSLA', insiderName: 'Elon Musk', filingDate: '2026-03-01',
      transactions: [{ code: 'S', acquiredDisposed: 'D', value: 1000000 }] },
    { ticker: 'TSLA', insiderName: 'Other', filingDate: '2026-03-01',
      transactions: [{ code: 'S', acquiredDisposed: 'D', value: 500000 }] },
  ];
  const clusters = detectClusterBuying(filings);
  assertEqual(clusters.length, 0);
});

console.log('\n=== calcStats Tests ===');

test('calcStats computes buy/sell ratio', () => {
  const filings = [
    enrichFiling(parseForm4(SAMPLE_XML)),
  ];
  const stats = calcStats(filings);
  assertEqual(stats.totalBuys, 1);
  assertEqual(stats.totalSells, 1);
  assertClose(stats.totalBuyValue, 174046, 1);
  assert(stats.buySellRatio !== null, 'ratio should not be null');
});

test('calcStats handles no sells', () => {
  const f = {
    transactions: [{ category: 'purchase', value: 100000 }],
  };
  const stats = calcStats([f]);
  assertEqual(stats.buySellRatio, null);
  assertEqual(stats.totalBuys, 1);
  assertEqual(stats.totalSells, 0);
});

console.log(`\n${'='.repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
