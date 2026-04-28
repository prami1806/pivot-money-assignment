const express = require('express');
const cors = require('cors');
const portfolioRouter = require('./routes/portfolio');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'pivot-money-backend' });
});

app.use('/api', portfolioRouter);

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error('[error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`pivot-money backend listening on :${PORT}`);
});
