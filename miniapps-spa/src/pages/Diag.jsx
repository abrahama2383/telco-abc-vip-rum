// Troubleshooting checks, run inside this WebView. Same checks as /diag.html, plus the lazy chunks loaded so far.
import { useEffect, useState } from 'react';
import { API, VIP_BUILD, dtAction } from '../api.js';

// /vip/ build, Regular number: RUM must be silent, so checks 1 to 4 and 7 pass when there is nothing
const SILENT = VIP_BUILD && window.telcoCategory !== 'VIP';

function snapshot() {
  const tag = document.querySelector('script[src*="/jstag/"]');
  const res = performance.getEntriesByType('resource');
  const beacons = res.filter(e => /\/bf\//.test(e.name));
  const last = beacons[beacons.length - 1];
  const chunks = res.filter(e => (VIP_BUILD ? /\/vip\/assets\/.*\.js$/ : /\/spa\/assets\/.*\.js$/).test(e.name)).map(e => e.name.split('/').pop());
  const rows = [
    ['1. RUM JavaScript loaded', typeof window.dtrum === 'object', 'typeof dtrum = ' + typeof window.dtrum],
    ['2. JavaScript tag served by the Cluster ActiveGate', !!tag && new URL(tag.src).host !== location.host, tag ? tag.src : 'no <script src=".../jstag/..."> on this page'],
    ['3. Session cookie (dtCookie)', /(^|; )dtCookie\w*=/.test(document.cookie), (document.cookie.match(/dtCookie\w*=[^;]*/) || ['dtCookie not set'])[0]],
    ['4. Beacon sent to the Cluster ActiveGate', beacons.length > 0, last ? beacons.length + ' beacon(s), last: ' + last.name.split('?')[0] : 'no /bf/ beacon yet: wait a few seconds and tap Run check again'],
    ['5. Lazy route chunks loaded', chunks.length > 0, chunks.join(', ') || 'none'],
    ['6. Business API call works', null, 'calling ' + API + '/debug/echo …'],
    ['7. x-dtc with pc= (frontend-backend linking)', null, ''],
  ];
  if (!VIP_BUILD) return rows;
  const on = !!window.dtrum && window.dtrum.isEnabled();
  if (SILENT) {
    const cookie = /(^|; )(dtCookie\w*|rxVisitor\w*)=/.test(document.cookie);
    rows[0] = ['1. RUM JavaScript not loaded (Regular)', !window.dtrum, 'typeof dtrum = ' + typeof window.dtrum];
    rows[1] = ['2. No JavaScript tag on the page (Regular)', !tag, tag ? tag.src : 'vip-gate.js did not write the tag'];
    rows[2] = ['3. No session cookie (Regular)', !cookie, cookie ? 'RUM cookie found: ' + document.cookie : 'no dtCookie, no rxVisitor'];
    rows[3] = ['4. No beacon sent (Regular)', !beacons.length, beacons.length + ' beacon(s)'];
    rows[6] = ['7. No x-dtc (Regular)', null, ''];
  }
  rows.push(['8. VIP gate', on !== SILENT, window.telcoCategory + ': RUM ' + (on ? 'enabled' : 'off')]);
  return rows;
}

export default function Diag() {
  const [rows, setRows] = useState(snapshot);

  function run() {
    const r = snapshot();
    setRows(r);
    const done = dtAction('Run Dynatrace check');
    const req = new XMLHttpRequest();
    req.open('GET', API + '/debug/echo');
    req.onload = () => {
      done();
      let echo = {};
      try { echo = JSON.parse(req.responseText); } catch (e) {}
      const next = r.slice();
      next[5] = [r[5][0], req.status === 200, 'HTTP ' + req.status + ' from ' + API + '/debug/echo'];
      // pc= ties the call to a user action; without it the trace links to nothing
      const pc = /pc="[^"]+"/.test(echo.xDtc || '');
      next[6] = req.status !== 200 ? [r[6][0], false, 'no answer from the API']
        : SILENT ? [r[6][0], !echo.xDtcReceived, 'xDtcReceived = ' + !!echo.xDtcReceived]
        : !echo.xDtcReceived ? [r[6][0], 'info', 'xDtcReceived = false: DEM only, no link to backend traces']
        : [r[6][0], pc, pc ? 'x-dtc with pc=: this call links to a user action and its trace'
          : 'x-dtc without pc=: no user action open, so no trace link'];
      setRows(next);
    };
    req.onerror = () => {
      done();
      const next = r.slice();
      next[5] = [r[5][0], false, 'XHR blocked (network or CORS)'];
      setRows(next);
    };
    req.send();
  }
  // The first beacon leaves when the page-load action closes, so wait a moment.
  useEffect(() => { const t = setTimeout(run, 1500); return () => clearTimeout(t); }, []);

  return (
    <main>
      {rows.map(([name, ok, val]) => (
        <div className="card chk" key={name}>
          <div className="top">
            <span>{name}</span>
            <span className={'badge ' + (ok === true ? 'pass' : ok === false ? 'fail' : '')}>
              {ok === true ? 'PASS' : ok === false ? 'FAIL' : ok === 'info' ? 'INFO' : '…'}
            </span>
          </div>
          <div className="val">{val}</div>
        </div>
      ))}
      <button className="wide" data-dtname="Run Dynatrace check" onClick={run}>Run check again</button>
    </main>
  );
}
