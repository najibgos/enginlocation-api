const Payment = require('../models/Payment');
const Reservation = require('../models/Reservation');
const Notification = require('../models/Notification');
const stripe = require('../config/stripe');
const { successResponse, errorResponse } = require('../utils/helpers');
const { saveNotification } = require('../utils/notifications');

// ========================
// CRÉER UNE INTENTION DE PAIEMENT (Stripe)
// ========================
exports.createPaymentIntent = async (req, res, next) => {
    try {
        const { reservationId } = req.body;

        // Vérifier la réservation
        const reservation = await Reservation.findById(reservationId)
            .populate('engin', 'titre')
            .populate('locataire', 'email nom prenom');

        if (!reservation) {
            return errorResponse(res, 'Réservation non trouvée', 404);
        }

        if (reservation.locataire._id.toString() !== req.user._id.toString()) {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        if (!['en_attente', 'confirmee'].includes(reservation.statut)) {
            return errorResponse(res, 'Cette réservation ne peut plus être payée', 400);
        }

        // Vérifier s'il y a déjà un paiement en cours
        const paymentExists = await Payment.findOne({
            reservation: reservationId,
            statutPaiement: 'traite'
        });
        if (paymentExists) {
            return errorResponse(res, 'Cette réservation a déjà été payée', 400);
        }

        // Créer le Payment Intent Stripe
        const montantEnCentimes = Math.round(reservation.prix.total * 100);
        const paymentIntent = await stripe.paymentIntents.create({
            amount: montantEnCentimes,
            currency: 'mad',
            metadata: {
                reservationId: reservation._id.toString(),
                userId: req.user._id.toString(),
                enginId: reservation.engin._id.toString()
            },
            description: `Réservation ${reservation.engin.titre} - ${reservation.dates.debut.toLocaleDateString('fr-FR')} au ${reservation.dates.fin.toLocaleDateString('fr-FR')}`,
            receipt_email: reservation.locataire.email,
            // Activer les méthodes de paiement
            payment_method_types: ['card']
        });

        // Créer l'enregistrement de paiement en base
        const payment = await Payment.create({
            reservation: reservationId,
            utilisateur: req.user._id,
            montant: reservation.prix.total,
            devise: 'MAD',
            methodePaiement: 'carte_bancaire',
            statutPaiement: 'en_attente',
            stripe: {
                paymentIntentId: paymentIntent.id,
                clientSecret: paymentIntent.client_secret
            }
        });

        successResponse(res, {
            clientSecret: paymentIntent.client_secret,
            paymentIntentId: paymentIntent.id,
            montant: reservation.prix.total
        }, 200, 'Intention de paiement créée');
    } catch (error) {
        next(error);
    }
};

// ========================
// WEBHOOK STRIPE
// ========================
exports.stripeWebhook = async (req, res, next) => {
    try {
        const signature = req.headers['stripe-signature'];
        let event;

        try {
            event = stripe.webhooks.constructEvent(
                req.body,
                signature,
                process.env.STRIPE_WEBHOOK_SECRET
            );
        } catch (error) {
            return res.status(400).send(`Webhook Error: ${error.message}`);
        }

        // Traiter l'événement
        switch (event.type) {
            case 'payment_intent.succeeded': {
                await handlePaymentSuccess(event.data.object);
                break;
            }
            case 'payment_intent.payment_failed': {
                await handlePaymentFailed(event.data.object);
                break;
            }
            case 'charge.refunded': {
                await handleRefund(event.data.object);
                break;
            }
            default:
                console.log(`Événement non traité: ${event.type}`);
        }

        successResponse(res, { received: true }, 200, 'Webhook traité');
    } catch (error) {
        next(error);
    }
};

// ========================
// GÉRER LE PAIEMENT RÉUSSI
// ========================
const handlePaymentSuccess = async (paymentIntent) => {
    try {
        const { reservationId } = paymentIntent.metadata;

        // Mettre à jour le paiement
        const payment = await Payment.findOneAndUpdate(
            { 'stripe.paymentIntentId': paymentIntent.id },
            {
                statutPaiement: 'traite',
                'stripe.customerId': paymentIntent.customer,
                'stripe.paymentMethodId': paymentIntent.payment_method
            },
            { new: true }
        );

        if (!payment) return;

        // Mettre à jour la réservation
        const reservation = await Reservation.findByIdAndUpdate(
            reservationId,
            {
                statut: 'confirmee',
                paiement: payment._id,
                $push: {
                    historiqueStatut: {
                        statut: 'confirmee',
                        commentaire: 'Paiement reçu automatiquement'
                    }
                }
            },
            { new: true }
        );

        if (!reservation) return;

        // Générer la facture
        payment.genererNumeroFacture();
        await payment.save();

        // Mettre à jour les statistiques du propriétaire
        const User = require('../models/User');
        await User.findByIdAndUpdate(reservation.proprietaire, {
            $inc: { 'statistiques.nombreReservations': 1, 'statistiques.revenusTotal': payment.montant }
        });

        // Notifications
        await saveNotification(
            Notification,
            reservation.locataire,
            'paiement_reussi',
            'Paiement confirmé',
            `Votre paiement de ${payment.montant} MAD a été confirmé pour la réservation`,
            reservation.proprietaire,
            { reservationId, paymentId: payment._id }
        );

        await saveNotification(
            Notification,
            reservation.proprietaire,
            'paiement_reussi',
            'Nouveau paiement reçu',
            `Un paiement de ${payment.montant} MAD a été reçu pour votre engin`,
            reservation.locataire,
            { reservationId, paymentId: payment._id }
        );
    } catch (error) {
        console.error('Erreur handlePaymentSuccess:', error.message);
    }
};

// ========================
// GÉRER LE PAIEMENT ÉCHOUÉ
// ========================
const handlePaymentFailed = async (paymentIntent) => {
    try {
        const payment = await Payment.findOneAndUpdate(
            { 'stripe.paymentIntentId': paymentIntent.id },
            { statutPaiement: 'echoue' },
            { new: true }
        );

        if (!payment) return;

        await saveNotification(
            Notification,
            payment.utilisateur,
            'paiement_echoue',
            'Paiement échoué',
            'Votre paiement a échoué. Veuillez réessayer.',
            null,
            { paymentId: payment._id }
        );
    } catch (error) {
        console.error('Erreur handlePaymentFailed:', error.message);
    }
};

// ========================
// GÉRER LE REMBOURSEMENT
// ========================
const handleRefund = async (charge) => {
    try {
        const payment = await Payment.findOne({
            'stripe.paymentIntentId': charge.payment_intent
        });

        if (!payment) return;

        payment.statutPaiement = 'rembourse';
        payment.remboursement = {
            montant: charge.amount_refunded / 100,
            stripeRefundId: charge.refunds?.data?.[0]?.id,
            raison: 'Remboursement automatique',
            dateRemboursement: new Date()
        };
        await payment.save();

        // Mettre à jour la réservation
        await Reservation.findByIdAndUpdate(payment.reservation, {
            statut: 'annulee',
            $push: {
                historiqueStatut: {
                    statut: 'annulee',
                    commentaire: 'Remboursement effectué'
                }
            }
        });
    } catch (error) {
        console.error('Erreur handleRefund:', error.message);
    }
};

// ========================
// HISTORIQUE DES PAIEMENTS (utilisateur)
// ========================
exports.getMyPayments = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filters = { utilisateur: req.user._id };

        const payments = await Payment.find(filters)
            .populate('reservation', 'dates prix')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Payment.countDocuments(filters);

        const totalPaid = await Payment.aggregate([
            { $match: { utilisateur: req.user._id, statutPaiement: 'traite' } },
            { $group: { _id: null, total: { $sum: '$montant' } } }
        ]);

        successResponse(res, {
            payments,
            totalPaid: totalPaid[0]?.total || 0
        });
    } catch (error) {
        next(error);
    }
};

// ========================
// STATISTIQUES DE REVENUS (propriétaire)
// ========================
exports.getOwnerRevenueStats = async (req, res, next) => {
    try {
        const { periode } = req.query;
        let dateDebut;

        if (periode === 'mois') {
            dateDebut = new Date();
            dateDebut.setMonth(dateDebut.getMonth() - 1);
        } else if (periode === 'annee') {
            dateDebut = new Date();
            dateDebut.setFullYear(dateDebut.getFullYear() - 1);
        } else if (periode === 'semaine') {
            dateDebut = new Date();
            dateDebut.setDate(dateDebut.getDate() - 7);
        } else {
            dateDebut = new Date();
            dateDebut.setDate(dateDebut.getDate() - 30);
        }

        const stats = await Payment.aggregate([
            {
                $match: {
                    statutPaiement: 'traite',
                    createdAt: { $gte: dateDebut }
                }
            },
            {
                $lookup: {
                    from: 'reservations',
                    localField: 'reservation',
                    foreignField: '_id',
                    as: 'reservationData'
                }
            },
            { $unwind: '$reservationData' },
            {
                $match: { 'reservationData.proprietaire': req.user._id }
            },
            {
                $group: {
                    _id: null,
                    revenusTotal: { $sum: '$montant' },
                    nombreTransactions: { $sum: 1 },
                    revenusMoyen: { $avg: '$montant' }
                }
            }
        ]);

        // Revenus par jour (graphique)
        const revenusParJour = await Payment.aggregate([
            {
                $match: {
                    statutPaiement: 'traite',
                    createdAt: { $gte: dateDebut }
                }
            },
            {
                $lookup: {
                    from: 'reservations',
                    localField: 'reservation',
                    foreignField: '_id',
                    as: 'reservationData'
                }
            },
            { $unwind: '$reservationData' },
            { $match: { 'reservationData.proprietaire': req.user._id } },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    total: { $sum: '$montant' },
                    nombre: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        successResponse(res, {
            periode,
            stats: stats[0] || { revenusTotal: 0, nombreTransactions: 0, revenusMoyen: 0 },
            revenusParJour
        });
    } catch (error) {
        next(error);
    }
};
