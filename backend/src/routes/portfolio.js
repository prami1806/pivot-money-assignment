const express = require('express');
const { buildPortfolio, buildSnapshot, listUsers } = require('../services/portfolio');

const router = express.Router();

router.get('/users', (req, res) => {
  res.json(listUsers());
});

router.get('/portfolio/:userId', (req, res) => {
  const { userId } = req.params;
  const users = listUsers();
  const exists = users.some((u) => u.userId === userId);
  if (!exists) {
    return res.status(404).json({ error: `Unknown userId: ${userId}` });
  }
  res.json(buildPortfolio(userId));
});

router.get('/transactions/:userId', (req, res) => {
  const { userId } = req.params;
  const portfolio = buildPortfolio(userId);
  res.json({ userId, transactions: portfolio.transactions });
});

router.get('/holdings/:userId', (req, res) => {
  const { userId } = req.params;
  const portfolio = buildPortfolio(userId);
  res.json({
    userId,
    holdings: portfolio.holdings,
    deposits: portfolio.deposits,
  });
});

router.get('/orders', (req, res) => {
  const snap = buildSnapshot();
  res.json({ orders: snap.orders });
});

router.get('/integrity', (req, res) => {
  const snap = buildSnapshot();
  res.json({
    holdings: {
      kept: snap.holdings.kept.length,
      shadowed: snap.holdings.shadowed.length,
    },
    transactions: {
      kept: snap.transactions.kept.length,
      shadowed: snap.transactions.shadowed.length,
    },
    orders: snap.orders.length,
  });
});

module.exports = router;
