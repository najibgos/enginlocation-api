const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const paymentController = require('../controllers/paymentController');

// Créer une intention de paiement
router.post('/create-intent', protect, paymentController.createPaymentIntent);

// Mes paiements
router.get('/my', protect, paymentController.getMyPayments);

// Statistiques de revenus (propriétaire)
router.get('/owner/stats', protect, authorize('owner', 'admin'), paymentController.getOwnerRevenueStats);

// Webhook Stripe (doit être brut, pas de JSON parsing)
router.post('/webhook', express.raw({ type: 'application/json' }), paymentController.stripeWebhook);

module.exports = router;
