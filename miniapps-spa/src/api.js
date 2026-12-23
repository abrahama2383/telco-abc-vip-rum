// Shared helpers. Plain XMLHttpRequest on purpose: the Dynatrace RUM JavaScript wraps XHR
// (and adds x-dtc when the URL matches the app's cross-origin regex).
const params = new URLSearchParams(location.search);
export const MSISDN = params.get('msisdn') || '081234567891';
// miniapp.<ip>.sslip.io -> api.<ip>.sslip.io: a different origin
export const API = location.protocol + '//' + location.host.replace(/^miniapp\./, 'api.') + '/api';

// /vip/ build: miniapps/vip-gate.js has already tagged the user, and only for VIP
export const VIP_BUILD = import.meta.env.MODE === 'vip';
if (!VIP_BUILD && window.dtrum) window.dtrum.identifyUser(MSISDN);

export function xhr(method, path, body) {
  return new Promise((resolve, reject) => {
    const r = new XMLHttpRequest();
    r.open(method, API + path);
    r.setRequestHeader('Content-Type', 'application/json');
    r.onload = () => {
      let data = null;
      try { data = JSON.parse(r.responseText); } catch (e) {}
      if (r.status >= 200 && r.status < 300) resolve(data);
      else reject((data && (data.error || data.message)) || 'HTTP ' + r.status);
    };
    r.onerror = () => reject('Jaringan bermasalah');
    r.send(body ? JSON.stringify(body) : null);
  });
}

// React.lazy loads a route with import(), a promise. A fetch in useEffect after that runs outside the
// 30 ms window after the tap, so the RUM JavaScript sends x-dtc without pc= and the call links to no
// user action (no trace). A custom action open around the call gives it a pc=.
// ?dtwrap=0 turns the wrapper off, to reproduce the problem.
const WRAP = params.get('dtwrap') !== '0';
export function dtAction(name) {
  const dt = WRAP && (!VIP_BUILD || window.telcoCategory === 'VIP') && window.dtrum;
  const id = dt ? dt.enterAction(name) : 0;
  return () => { if (id) dt.leaveAction(id); };
}
// GET on mount, inside its own user action
export function load(name, path) {
  const done = dtAction(name);
  const p = xhr('GET', path);
  p.then(done, done);
  return p;
}

export const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
