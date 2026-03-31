const Review = require('../models/Review');
const Reservation = require('../models/Reservation');
const Notification = require('../models/Notification');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/helpers');
const { saveNotification } = require('../utils/notifications');

// ========================
// AJOUTER UN AVIS
// ========================
exports.createReview = async (req, res, next) => {
    try {
        const { enginId, note, titre, commentaire, pointsFort, photos } = req.body;

        // Vérifier si l'utilisateur a déjà laissé un avis pour cet engin
        const existingReview = await Review.findOne({
            engin: enginId,
            utilisateur: req.user._id
        });
        if (existingReview) {
            return errorResponse(res, 'Vous avez déjà laissé un avis pour cet engin', 400);
        }

        // Vérifier si l'utilisateur a une réservation terminée pour cet engin
        const hasReservation = await Reservation.findOne({
            engin: enginId,
            locataire: req.user._id,
            statut: 'terminee'
        });
        if (!hasReservation) {
            return errorResponse(res, 'Vous devez avoir une réservation terminée pour laisser un avis', 400);
        }

        // Créer l'avis
        const review = await Review.create({
            engin: enginId,
            utilisateur: req.user._id,
            reservation: hasReservation._id,
            note,
            titre: titre || '',
            commentaire,
            pointsFort: pointsFort || [],
            photos: photos || []
        });

        // Mettre à jour la réservation avec la référence de l'avis
        await Reservation.findByIdAndUpdate(hasReservation._id, { avis: review._id });

        // Mettre à jour les statistiques de l'utilisateur
        const User = require('../models/User');
        await User.findByIdAndUpdate(req.user._id, {
            $inc: { 'statistiques.nombreAvisDonnes': 1 }
        });

        // Notification au propriétaire de l'engin
        const Engin = require('../models/Engin');
        const engin = await Engin.findById(enginId);
        if (engin) {
            await saveNotification(
                Notification,
                engin.proprietaire,
                'nouvel_avis',
                'Nouvel avis reçu',
                `Un client a laissé un avis de ${note}/5 pour votre engin`,
                req.user._id,
                { reviewId: review._id, enginId }
            );
        }

        successResponse(res, { review }, 201, 'Avis ajouté avec succès');
    } catch (error) {
        next(error);
    }
};

// ========================
// AVIS D'UN ENGIN
// ========================
exports.getEnginReviews = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const reviews = await Review.find({ engin: req.params.enginId })
            .populate('utilisateur', 'nom prenom photo')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Review.countDocuments({ engin: req.params.enginId });

        // Statistiques des avis
        const stats = await Review.aggregate([
            { $match: { engin: require('mongoose').Types.ObjectId(req.params.enginId) } },
            {
                $group: {
                    _id: null,
                    noteMoyenne: { $avg: '$note' },
                    nombreAvis: { $sum: 1 },
                    distribution: {
                        $push: '$note'
                    }
                }
            }
        ]);

        // Distribution par note
        const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        if (stats.length > 0) {
            stats[0].distribution.forEach(note => {
                distribution[note] = (distribution[note] || 0) + 1;
            });
        }

        successResponse(res, {
            reviews,
            stats: {
                noteMoyenne: stats[0]?.noteMoyenne ? Math.round(stats[0].noteMoyenne * 10) / 10 : 0,
                nombreAvis: stats[0]?.nombreAvis || 0,
                distribution
            }
        });
    } catch (error) {
        next(error);
    }
};

// ========================
// RÉPONDRE À UN AVIS (propriétaire)
// ========================
exports.replyToReview = async (req, res, next) => {
    try {
        const { texte } = req.body;

        const review = await Review.findById(req.params.id);
        if (!review) {
            return errorResponse(res, 'Avis non trouvé', 404);
        }

        // Vérifier que l'utilisateur est le propriétaire de l'engin
        const Engin = require('../models/Engin');
        const engin = await Engin.findById(review.engin);
        if (!engin || (engin.proprietaire.toString() !== req.user._id.toString() && req.user.role !== 'admin')) {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        review.reponseProprietaire = {
            texte,
            date: new Date()
        };
        await review.save();

        // Notification
        await saveNotification(
            Notification,
            review.utilisateur,
            'reponse_avis',
            'Réponse à votre avis',
            'Le propriétaire a répondu à votre avis',
            engin.proprietaire,
            { reviewId: review._id }
        );

        successResponse(res, { review }, 200, 'Réponse ajoutée');
    } catch (error) {
        next(error);
    }
};

// ========================
// SIGNALER UN AVIS
// ========================
exports.flagReview = async (req, res, next) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) {
            return errorResponse(res, 'Avis non trouvé', 404);
        }

        review.estSignalee = true;
        await review.save();

        successResponse(res, null, 200, 'Avis signalé');
    } catch (error) {
        next(error);
    }
};

// ========================
// SUPPRIMER UN AVIS (admin ou utilisateur)
// ========================
exports.deleteReview = async (req, res, next) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) {
            return errorResponse(res, 'Avis non trouvé', 404);
        }

        if (review.utilisateur.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        await review.deleteOne();
        successResponse(res, null, 200, 'Avis supprimé');
    } catch (error) {
        next(error);
    }
};
