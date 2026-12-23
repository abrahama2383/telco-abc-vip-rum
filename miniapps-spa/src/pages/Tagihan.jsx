import { useEffect, useState } from 'react';
import { MSISDN, load, rp } from '../api.js';

export default function Tagihan({ toast }) {
  const [bill, setBill] = useState(null);
  const fetchBill = () => load('Load bill', '/bill/' + MSISDN).then(setBill, e => toast(e));
  useEffect(() => { fetchBill(); }, []);

  const rows = bill && [['Periode', bill.period], ['Internet', bill.usageGb + ' GB'], ['Telepon', bill.calls + ' menit'],
    ['SMS', bill.sms], ['Sisa pulsa', rp(bill.balance)], ['Sisa kuota', bill.quotaGb.toFixed(1) + ' GB']];

  return (
    <main>
      <div className="card" style={{ display: 'block' }}>
        {rows ? rows.map(([k, v]) => <div className="row" key={k}><span>{k}</span><b>{v}</b></div>) : 'Memuat…'}
      </div>
      <button className="wide" data-dtname="Refresh Pemakaian" onClick={fetchBill}>Muat ulang</button>
    </main>
  );
}
