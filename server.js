// server.js - multi pairs via GMO public ticker (no API key) with decimals per pair
const express = require('express');
const axios = require('axios');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.static('public'));

const mapToGmo = (pair) => {
  const p = (pair || '').toUpperCase();
  const known = {
    USDJPY: 'USD_JPY',
    EURJPY: 'EUR_JPY',
    EURUSD: 'EUR_USD',
    GBPUSD: 'GBP_USD',
    GBPJPY: 'GBP_JPY',
    AUDJPY: 'AUD_JPY',
  };
  return known[p] || null;
};

// 小数桁数をペアで切替（…JPY → 2桁、それ以外 → 4桁）
const decimalsFor = (pair) => (pair.endsWith('JPY') ? 2 : 4);

// 1銘柄
app.get('/price', async (req, res) => {
  try {
    const pair = (req.query.pair || 'USDJPY').toUpperCase();
    const symbol = mapToGmo(pair);
    if (!symbol) return res.status(400).json({ error: 'unsupported pair' });

    const { data } = await axios.get('https://forex-api.coin.z.com/public/v1/ticker', { timeout: 5000 });
    if (!data || !Array.isArray(data.data)) throw new Error('bad response');

    const row = data.data.find(r => r.symbol === symbol && r.status === 'OPEN');
    if (!row) throw new Error(`${symbol} not found or market closed`);

    const bid = Number(row.bid), ask = Number(row.ask);
    if (!Number.isFinite(bid) || !Number.isFinite(ask)) throw new Error('NaN');

    const mid = (bid + ask) / 2;
    const d = decimalsFor(pair);

    res.json({
      pair,
      price: Number(mid.toFixed(d)),
      bid:   Number(bid.toFixed(d)),
      ask:   Number(ask.toFixed(d)),
      ts: row.timestamp
    });
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) });
  }
});

// 複数銘柄
app.get('/prices', async (req, res) => {
  try {
    const pairs = String(req.query.pairs || 'USDJPY').split(',').map(s => s.trim().toUpperCase());
    const symbols = pairs.map(mapToGmo);
    if (symbols.some(s => !s)) return res.status(400).json({ error: 'unsupported pair in list' });

    const { data } = await axios.get('https://forex-api.coin.z.com/public/v1/ticker', { timeout: 5000 });
    if (!data || !Array.isArray(data.data)) throw new Error('bad response');

    const out = {};
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i];
      const symbol = symbols[i];
      const row = data.data.find(r => r.symbol === symbol && r.status === 'OPEN');
      if (!row) { out[pair] = null; continue; }
      const bid = Number(row.bid), ask = Number(row.ask), mid = (bid + ask) / 2;
      const d = decimalsFor(pair);
      out[pair] = {
        price: Number(mid.toFixed(d)),
        bid:   Number(bid.toFixed(d)),
        ask:   Number(ask.toFixed(d)),
        ts: row.timestamp
      };
    }
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) });
  }
});

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));





