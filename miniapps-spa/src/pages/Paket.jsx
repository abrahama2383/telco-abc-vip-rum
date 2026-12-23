import { useEffect, useState } from 'react';
import { MSISDN, load, rp, xhr } from '../api.js';

export default function Paket({ toast, refresh }) {
  const [pkgs, setPkgs] = useState([]);
  const [busy, setBusy] = useState(null);
  useEffect(() => { load('Load packages', '/packages').then(setPkgs, e => toast(e)); }, []);

  async function buy(p) {
    setBusy(p.id);
    try {
      const res = await xhr('POST', '/packages/purchase', { msisdn: MSISDN, packageId: p.id });
      toast(`Berhasil ${res.package.name} (${res.trxId})`, true);
      refresh();
    } catch (e) {
      toast('Gagal: ' + e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <main>
      {pkgs.map(p => (
        <div className="card" key={p.id}>
          <div className="info">
            <div className="title">{p.name}</div>
            <div className="sub">{p.gb} GB · {p.days} hari</div>
            <div className="price">{rp(p.price)}</div>
          </div>
          <button data-dtname={'Beli ' + p.name} disabled={busy === p.id} onClick={() => buy(p)}>Beli</button>
        </div>
      ))}
    </main>
  );
}
