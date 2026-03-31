const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/auth');
const reviewController = require('../controllers/reviewController');

// Routes publiques
router.get('/engin/:enginId', reviewController.getEnginReviews);

// Routes protégées
router.post('/', protect, reviewController.createReview);
router.put('/:id/reply', protect, authorize('owner', 'admin'), reviewController.replyToReview);
router.put('/:id/flag', protect, reviewController.flagReview);
router.delete('/:id', protect, reviewController.deleteReview);

module.exports = router;
