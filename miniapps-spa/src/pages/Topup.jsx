import { useState } from 'react';
import { MSISDN, rp, xhr } from '../api.js';

const AMOUNTS = [10000, 25000, 50000, 100000, 200000, 500000];

export default function Topup({ toast, refresh }) {
  const [amount, setAmount] = useState(50000);
  const [method, setMethod] = useState('EWALLET');
  const [busy, setBusy] = useState(false);

  async function pay() {
    setBusy(true);
    try {
      const res = await xhr('POST', '/topup', { msisdn: MSISDN, amount, method });
      toast(`Isi pulsa ${rp(amount)} berhasil (${res.trxId})`, true);
      refresh();
    } catch (e) {
      toast('Gagal: ' + e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <label>Pilih nominal</label>
      <div className="grid">
        {AMOUNTS.map(a => (
          <button key={a} className={a === amount ? 'sel' : ''} onClick={() => setAmount(a)}>{a / 1000}rb</button>
        ))}
      </div>
      <label htmlFor="method">Metode bayar</label>
      <select id="method" value={method} onChange={e => setMethod(e.target.value)}>
        <option value="EWALLET">E-Wallet</option>
        <option value="VA">Virtual Account</option>
        <option value="CC">Kartu Kredit</option>
      </select>
      <button className="wide" data-dtname="Bayar Isi Pulsa" disabled={busy} onClick={pay}>Bayar</button>
    </main>
  );
}
