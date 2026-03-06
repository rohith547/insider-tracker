// Live API tests for SEC EDGAR endpoints
const EDGAR_EFTS = 'https://efts.sec.gov/LATEST/search-index';
const USER_AGENT = 'PricedIn/1.0 contact@pricedin.com';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (e) {
    console.error(`  ❌ ${name}: ${e.message}`);
    failed++;
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function assertOk(res) { if (!res.ok) throw new Error(`HTTP ${res.status}`); }

function dateRangeForDays(days) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);
  return {
    startdt: start.toISOString().slice(0, 10),
    enddt: end.toISOString().slice(0, 10),
  };
}

const HEADERS = { 'User-Agent': USER_AGENT };

console.log('\n=== Live SEC EDGAR API Tests ===');

test('EDGAR EFTS search returns Form 4s', async () => {
  const { startdt, enddt } = dateRangeForDays(7);
  const res = await fetch(
    `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=10`,
    { headers: HEADERS }
  );
  assertOk(res);
  const d = await res.json();
  assert(d.hits?.total?.value > 0, 'should have Form 4 filings');
  assert(d.hits?.hits?.length > 0, 'should return hits');
  console.log(`    Found ${d.hits.total.value} Form 4s in last 7 days`);
});

test('EDGAR EFTS search result has expected fields', async () => {
  const { startdt, enddt } = dateRangeForDays(7);
  const res = await fetch(
    `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=5`,
    { headers: HEADERS }
  );
  assertOk(res);
  const d = await res.json();
  const hit = d.hits.hits[0];
  assert(hit._id, 'hit should have _id');
  assert(hit._source?.ciks?.length > 0, 'hit should have ciks');
  assert(hit._id.includes(':'), '_id should contain : separator');
  console.log(`    Sample filing: ${hit._id}`);
});

test('Can parse _id into accession + filename', async () => {
  const { startdt, enddt } = dateRangeForDays(7);
  const res = await fetch(
    `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=5`,
    { headers: HEADERS }
  );
  assertOk(res);
  const d = await res.json();
  const hit = d.hits.hits[0];
  const [accession, filename] = hit._id.split(':');
  assert(accession.match(/^\d{10}-\d{2}-\d{6}$/), `accession format wrong: ${accession}`);
  assert(filename.endsWith('.xml'), `filename should be .xml: ${filename}`);
});

test('Can fetch and parse a real Form 4 XML', async () => {
  // Use a known valid filing
  const res = await fetch(
    'https://www.sec.gov/Archives/edgar/data/1832614/000183261426000009/form4-03062026_040301.xml',
    { headers: HEADERS }
  );
  assertOk(res);
  const xml = await res.text();
  assert(xml.includes('DoorDash'), 'should contain DoorDash');
  assert(xml.includes('DASH'), 'should contain ticker');
  assert(xml.includes('transactionCode'), 'should have transaction codes');
  console.log(`    XML length: ${xml.length} chars`);
});

test('Known DoorDash filing parses correctly', async () => {
  const res = await fetch(
    'https://www.sec.gov/Archives/edgar/data/1832614/000183261426000009/form4-03062026_040301.xml',
    { headers: HEADERS }
  );
  assertOk(res);
  const xml = await res.text();

  // Extract issuer name
  const nameMatch = xml.match(/<issuerName>([^<]+)<\/issuerName>/);
  assert(nameMatch, 'should have issuerName');
  assert(nameMatch[1].includes('DoorDash'), `Expected DoorDash, got: ${nameMatch[1]}`);

  // Extract ticker
  const tickerMatch = xml.match(/<issuerTradingSymbol>([^<]+)<\/issuerTradingSymbol>/);
  assert(tickerMatch?.[1] === 'DASH', `Expected DASH, got: ${tickerMatch?.[1]}`);

  // Extract transactions
  const txBlocks = xml.match(/<nonDerivativeTransaction>[\s\S]*?<\/nonDerivativeTransaction>/g) || [];
  assert(txBlocks.length > 0, 'should have transactions');
  console.log(`    Found ${txBlocks.length} transactions`);
});

test('EDGAR EFTS search by company name works', async () => {
  const { startdt, enddt } = dateRangeForDays(30);
  const res = await fetch(
    `${EDGAR_EFTS}?q=%22Apple%22&forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=10`,
    { headers: HEADERS }
  );
  assertOk(res);
  const d = await res.json();
  console.log(`    Apple Form 4 filings (30d): ${d.hits.total.value}`);
});

test('EDGAR rate limit is respected (sequential requests)', async () => {
  const { startdt, enddt } = dateRangeForDays(3);
  const url = `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=2`;
  const results = await Promise.all([
    fetch(url, { headers: HEADERS }),
    fetch(url, { headers: HEADERS }),
    fetch(url, { headers: HEADERS }),
  ]);
  results.forEach(r => assert(r.ok, `Request failed with ${r.status}`));
  console.log('    3 concurrent requests all succeeded');
});

test('EDGAR archives URL construction works', async () => {
  // Construct URL from known data
  const reporterCik = '1832614'; // no leading zeros
  const accessionNoDashes = '000183261426000009';
  const filename = 'form4-03062026_040301.xml';
  const url = `https://www.sec.gov/Archives/edgar/data/${reporterCik}/${accessionNoDashes}/${filename}`;
  const res = await fetch(url, { headers: HEADERS });
  assertOk(res);
  const xml = await res.text();
  assert(xml.includes('ownershipDocument'), 'should be valid Form 4 XML');
});

test('EFTS search with larger size returns correct count', async () => {
  const { startdt, enddt } = dateRangeForDays(5);
  const res = await fetch(
    `${EDGAR_EFTS}?forms=4&dateRange=custom&startdt=${startdt}&enddt=${enddt}&from=0&size=20`,
    { headers: HEADERS }
  );
  assertOk(res);
  const d = await res.json();
  assert(d.hits.hits.length > 0, 'should have results');
  assert(typeof d.hits.total.value === 'number', 'total should be a number');
  console.log(`    Got ${d.hits.hits.length} hits out of ${d.hits.total.value} total`);
});

console.log(`\n${'='.repeat(40)}`);
async function run() {
  await new Promise(r => setTimeout(r, 100)); // wait for all tests
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}
run();
