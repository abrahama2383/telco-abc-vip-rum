// Telco ABC mini-apps as one single-page app. Each route is a React.lazy chunk, loaded on first visit.
// Routing uses the History API (/spa/paket, /spa/topup, ...), which the RUM JavaScript sees as page changes.
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../miniapps/style.css';
import './spa.css';
import { MSISDN, VIP_BUILD, load, rp } from './api.js';

const PAGES = {
  paket: { title: 'Paket Data', tab: '📶 Paket', Page: lazy(() => import('./pages/Paket.jsx')) },
  topup: { title: 'Isi Pulsa', tab: '💳 Pulsa', Page: lazy(() => import('./pages/Topup.jsx')) },
  tagihan: { title: 'Pemakaian Bulan Ini', tab: '📊 Pemakaian', Page: lazy(() => import('./pages/Tagihan.jsx')) },
  diag: { title: 'Cek Dynatrace', tab: '🩺 Cek', Page: lazy(() => import('./pages/Diag.jsx')) },
};
const BASE = import.meta.env.BASE_URL; // '/spa/'
const routeFromUrl = () => {
  const id = location.pathname.slice(BASE.length).split('/')[0];
  return PAGES[id] ? id : 'paket';
};

function Header({ title, rev }) {
  const [sub, setSub] = useState(null);
  useEffect(() => { load('Load subscriber', '/subscriber/' + MSISDN).then(setSub, () => {}); }, [rev]);
  return (
    <div className="head">
      <h1>{title}</h1>
      <div className="num">Nomor {MSISDN}{VIP_BUILD && <span className={'badge cat ' + window.telcoCategory}>{window.telcoCategory}</span>}</div>
      <div className="stats">
        <div><b>{sub ? rp(sub.balance) : '-'}</b><span>Pulsa</span></div>
        <div><b>{sub ? sub.quotaGb.toFixed(1) + ' GB' : '-'}</b><span>Kuota</span></div>
      </div>
    </div>
  );
}

function App() {
  const [route, setRoute] = useState(routeFromUrl);
  const [rev, setRev] = useState(0); // bump to reload the balance header
  const [toast, setToast] = useState(null);
  const { title, Page } = PAGES[route];

  useEffect(() => {
    const onPop = () => setRoute(routeFromUrl());
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { document.title = 'Telco ABC - ' + title; }, [title]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const go = id => {
    if (id === route) return;
    history.pushState(null, '', BASE + id + location.search); // keep ?msisdn=
    setRoute(id);
  };

  return (
    <>
      <Header title={title} rev={rev} />
      <Suspense fallback={<main><div className="card">Memuat…</div></main>}>
        <Page toast={(msg, ok) => setToast({ msg, ok })} refresh={() => setRev(r => r + 1)} />
      </Suspense>
      <nav className="tabs">
        {Object.entries(PAGES).map(([id, p]) => (
          <button key={id} className={id === route ? 'on' : ''} data-dtname={'Tab ' + p.title} onClick={() => go(id)}>{p.tab}</button>
        ))}
      </nav>
      <div className={'toast' + (toast ? ' show ' + (toast.ok ? 'ok' : 'err') : '')}>{toast && toast.msg}</div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
