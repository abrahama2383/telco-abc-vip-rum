// node vip-gate.test.js: runs miniapps/vip-gate.js against a fake page and a fake dtrum
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const code = fs.readFileSync(new URL('../miniapps/vip-gate.js', import.meta.url), 'utf8');
function run(search, store = {}, cookie = '') {
  const calls = [], written = [], cleared = [];
  const window = { dtrum: new Proxy({}, { get: (_, k) => () => calls.push(k) }) };
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const document = {
    currentScript: { dataset: { tag: 'TAG' } }, write: s => written.push(s),
    get cookie() { return cookie; }, set cookie(c) { cleared.push(c); },
  };
  vm.runInNewContext(code, { window, document, localStorage, URLSearchParams, location: { search, hostname: 'a.b.c' } });
  if (written.length) window.telcoVipStart();
  return { cat: window.telcoCategory, tag: written.join('').includes('src="TAG"'), calls: calls.join(), cleared };
}
const store = {};
const vip = n => run('?msisdn=' + n, store);
assert.deepEqual(vip('081234567890'), { cat: 'VIP', tag: true, calls: 'enable,identifyUser,sendSessionProperties', cleared: [] });
assert.equal(vip('081234567890').calls, 'enable,identifyUser,sendSessionProperties');
assert.equal(vip('081234567892').calls, 'enable,endSession,identifyUser,sendSessionProperties');
for (const q of ['?msisdn=081234567891', '', '?msisdn=', '?msisdn=abc'])
  assert.deepEqual(run(q), { cat: 'Regular', tag: false, calls: '', cleared: [] });
const r = run('?msisdn=081234567891', {}, 'dtCookiex=1; other=2');
assert.ok(r.cleared.some(c => c.includes('domain=b.c')) && r.cleared.every(c => c.startsWith('dtCookiex=;')));
console.log('gate ok');
