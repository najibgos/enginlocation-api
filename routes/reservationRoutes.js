const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const reservationController = require('../controllers/reservationController');

// Routes protégées - Création
router.post('/', protect, reservationController.createReservation);

// Mes réservations (locataire)
router.get('/my', protect, reservationController.getMyReservations);

// Réservations reçues (propriétaire)
router.get('/owner', protect, authorize('owner', 'admin'), reservationController.getOwnerReservations);

// Statistiques des réservations (propriétaire)
router.get('/stats', protect, authorize('owner', 'admin'), reservationController.getReservationStats);

// Détail d'une réservation
router.get('/:id', protect, reservationController.getReservationById);

// Changer le statut (propriétaire)
router.put('/:id/status', protect, authorize('owner', 'admin'), reservationController.updateReservationStatus);

// Annuler une réservation (locataire)
router.put('/:id/cancel', protect, reservationController.cancelReservation);

module.exports = router;
