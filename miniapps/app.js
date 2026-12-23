// Shared helper for Telco ABC mini-apps (runs inside the React Native WebView).
// Plain XMLHttpRequest on purpose: Dynatrace RUM JS wraps XHR and adds the x-dtc header,
// which the OneAgent on the API side uses to link this user action to its PurePath.
var params = new URLSearchParams(location.search);
var MSISDN = params.get('msisdn') || '081234567891';
// miniapp.<ip>.sslip.io -> api.<ip>.sslip.io : different origin, so x-dtc must be allowed for this domain
var API = location.protocol + '//' + location.host.replace(/^miniapp\./, 'api.') + '/api';

if (window.dtrum) dtrum.identifyUser(MSISDN);

function xhr(method, path, body, cb) {
  var r = new XMLHttpRequest();
  r.open(method, API + path);
  r.setRequestHeader('Content-Type', 'application/json');
  r.onload = function () {
    var data = null;
    try { data = JSON.parse(r.responseText); } catch (e) {}
    cb(r.status >= 200 && r.status < 300 ? null : (data && (data.error || data.message)) || ('HTTP ' + r.status), data);
  };
  r.onerror = function () { cb('Jaringan bermasalah'); };
  r.send(body ? JSON.stringify(body) : null);
}

function rp(n) { return 'Rp' + Number(n).toLocaleString('id-ID'); }
function $(id) { return document.getElementById(id); }

function toast(msg, ok) {
  var t = $('toast');
  t.textContent = msg;
  t.className = 'toast show ' + (ok ? 'ok' : 'err');
  setTimeout(function () { t.className = 'toast'; }, 2800);
}

function loadHeader() {
  $('msisdn').textContent = MSISDN;
  xhr('GET', '/subscriber/' + MSISDN, null, function (err, s) {
    if (err) return;
    $('balance').textContent = rp(s.balance);
    $('quota').textContent = s.quotaGb.toFixed(1) + ' GB';
  });
}
