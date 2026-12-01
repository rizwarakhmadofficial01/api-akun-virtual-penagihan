'use strict';
// NFR-01: 50 permintaan GET bersamaan, 20 putaran (1000 permintaan) pada GET /invoices/{id}
const { start } = require('../test/helpers');
(async () => {
  const h = await start();
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 100000, due_date: new Date(Date.now() + 864e5).toISOString() } })).body;
  const CONC = 50, ROUNDS = 20, lat = [];
  for (let r = 0; r < 3; r++) await h.call('GET', `/invoices/${inv.invoice_id}`, { token }); // pemanasan
  const t0 = performance.now(); let non200 = 0;
  for (let r = 0; r < ROUNDS; r++) {
    await Promise.all(Array.from({ length: CONC }, async () => {
      const s = performance.now(); const res = await h.call('GET', `/invoices/${inv.invoice_id}`, { token });
      lat.push(performance.now() - s); if (res.status !== 200) non200++;
    }));
  }
  const total = (performance.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  const q = (p) => lat[Math.min(lat.length - 1, Math.ceil(p * lat.length) - 1)];
  const out = { permintaan: lat.length, konkurensi: CONC, non200, durasi_detik: +total.toFixed(2), throughput_rps: +(lat.length / total).toFixed(1),
    p50_ms: +q(0.5).toFixed(1), p95_ms: +q(0.95).toFixed(1), p99_ms: +q(0.99).toFixed(1), maks_ms: +lat[lat.length - 1].toFixed(1),
    persen_di_bawah_2000ms: +(100 * lat.filter((x) => x < 2000).length / lat.length).toFixed(1) };
  console.log(JSON.stringify(out, null, 2)); h.close();
})();
