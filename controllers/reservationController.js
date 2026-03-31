const Reservation = require('../models/Reservation');
const Engin = require('../models/Engin');
const Notification = require('../models/Notification');
const { successResponse, errorResponse, paginatedResponse, calculerFraisService, calculerLivraison, calculateDistance } = require('../utils/helpers');
const { saveNotification, notifyReservation } = require('../utils/notifications');

// ========================
// CRÉER UNE RÉSERVATION
// ========================
exports.createReservation = async (req, res, next) => {
    try {
        const { enginId, dates, livraison, messageLocataire } = req.body;

        // Vérifier que l'engin existe et est disponible
        const engin = await Engin.findById(enginId);
        if (!engin) {
            return errorResponse(res, 'Engin non trouvé', 404);
        }
        if (!engin.disponibilite.estDisponible) {
            return errorResponse(res, 'Cet engin n\'est pas disponible', 400);
        }
        if (engin.proprietaire.toString() === req.user._id.toString()) {
            return errorResponse(res, 'Vous ne pouvez pas réserver votre propre engin', 400);
        }

        // Vérifier la disponibilité aux dates demandées
        const debut = new Date(dates.debut);
        const fin = new Date(dates.fin);
        if (fin <= debut) {
            return errorResponse(res, 'La date de fin doit être après la date de début', 400);
        }

        const duree = Math.ceil((fin - debut) / (1000 * 60 * 60 * 24));
        if (duree < 1) {
            return errorResponse(res, 'La durée minimale de réservation est de 1 jour', 400);
        }

        // Vérifier les conflits de dates
        const conflit = await Reservation.findOne({
            engin: enginId,
            statut: { $in: ['en_attente', 'confirmee', 'active'] },
            $or: [
                { 'dates.debut': { $lte: fin }, 'dates.fin': { $gte: debut } }
            ]
        });
        if (conflit) {
            return errorResponse(res, 'Cet engin n\'est pas disponible pour ces dates', 400);
        }

        // Calculer les coûts
        const prixUnitaire = engin.prixJour;
        const sousTotal = prixUnitaire * duree;

        // Calculer les frais de livraison
        let fraisLivraison = 0;
        if (livraison && livraison.type === 'livraison' && livraison.adresseLivraison) {
            const distance = calculateDistance(
                engin.localisation.coordonnees.lat,
                engin.localisation.coordonnees.lng,
                livraison.coordonneesLivraison?.lat || engin.localisation.coordonnees.lat,
                livraison.coordonneesLivraison?.lng || engin.localisation.coordonnees.lng
            );
            fraisLivraison = calculerLivraison(distance, engin.localisation.coutLivraisonParKm);
            if (engin.localisation.livGratuite && distance <= engin.localisation.rayonLivraison) {
                fraisLivraison = 0;
            }
        }

        const fraisService = calculerFraisService(sousTotal);
        const caution = engin.caution;
        const total = sousTotal + fraisService + fraisLivraison;

        // Créer la réservation
        const reservation = await Reservation.create({
            engin: enginId,
            locataire: req.user._id,
            proprietaire: engin.proprietaire,
            dates: { debut, fin },
            duree,
            prix: {
                prixUnitaire,
                sousTotal,
                fraisLivraison,
                fraisService,
                caution,
                total,
                devise: 'MAD'
            },
            livraison: livraison ? {
                type: livraison.type,
                adresseLivraison: livraison.adresseLivraison || '',
                coordonneesLivraison: livraison.coordonneesLivraison || null,
                cout: fraisLivraison
            } : undefined,
            messageLocataire: messageLocataire || '',
            historiqueStatut: [{
                statut: 'en_attente',
                utilisateur: req.user._id,
                commentaire: 'Réservation créée'
            }]
        });

        // Envoyer les notifications
        await notifyReservation(
            { Notification },
            reservation,
            'reservation_en_attente',
            '{role} demande de réservation',
            `Nouvelle réservation pour ${engin.titre} du ${debut.toLocaleDateString('fr-FR')} au ${fin.toLocaleDateString('fr-FR')}`
        );

        successResponse(res, { reservation }, 201, 'Réservation créée avec succès');
    } catch (error) {
        next(error);
    }
};

// ========================
// MES RÉSERVATIONS (locataire)
// ========================
exports.getMyReservations = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filters = { locataire: req.user._id };
        if (req.query.statut) filters.statut = req.query.statut;

        const reservations = await Reservation.find(filters)
            .populate('engin', 'titre photos prixJour localisation')
            .populate('proprietaire', 'nom prenom photo telephone')
            .populate('avis')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Reservation.countDocuments(filters);
        paginatedResponse(res, reservations, page, limit, total);
    } catch (error) {
        next(error);
    }
};

// ========================
// RÉSERVATIONS REÇUES (propriétaire)
// ========================
exports.getOwnerReservations = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filters = { proprietaire: req.user._id };
        if (req.query.statut) filters.statut = req.query.statut;

        const reservations = await Reservation.find(filters)
            .populate('engin', 'titre photos prixJour')
            .populate('locataire', 'nom prenom photo telephone')
            .populate('avis')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Reservation.countDocuments(filters);
        paginatedResponse(res, reservations, page, limit, total);
    } catch (error) {
        next(error);
    }
};

// ========================
// DÉTAIL D'UNE RÉSERVATION
// ========================
exports.getReservationById = async (req, res, next) => {
    try {
        const reservation = await Reservation.findById(req.params.id)
            .populate('engin', 'titre photos prixJour caracteristiques localisation')
            .populate('locataire', 'nom prenom photo telephone email')
            .populate('proprietaire', 'nom prenom photo telephone')
            .populate('avis');

        if (!reservation) {
            return errorResponse(res, 'Réservation non trouvée', 404);
        }

        // Vérifier l'autorisation
        if (reservation.locataire._id.toString() !== req.user._id.toString() &&
            reservation.proprietaire._id.toString() !== req.user._id.toString() &&
            req.user.role !== 'admin') {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        successResponse(res, { reservation });
    } catch (error) {
        next(error);
    }
};

// ========================
// CHANGER LE STATUT D'UNE RÉSERVATION (propriétaire)
// ========================
exports.updateReservationStatus = async (req, res, next) => {
    try {
        const { statut, commentaire, motifRefus } = req.body;

        const reservation = await Reservation.findById(req.params.id);
        if (!reservation) {
            return errorResponse(res, 'Réservation non trouvée', 404);
        }

        // Seul le propriétaire peut changer le statut
        if (reservation.proprietaire.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        // Valider les transitions de statut
        const transitionsValides = {
            'en_attente': ['confirmee', 'refusee'],
            'confirmee': ['active', 'annulee'],
            'active': ['terminee']
        };

        if (!transitionsValides[reservation.statut]?.includes(statut)) {
            return errorResponse(res, `Transition invalide de "${reservation.statut}" vers "${statut}"`, 400);
        }

        // Mettre à jour le statut
        reservation.statut = statut;
        reservation.historiqueStatut.push({
            statut,
            utilisateur: req.user._id,
            commentaire: commentaire || ''
        });

        if (motifRefus) {
            reservation.noteMotifRefus = motifRefus;
        }

        // Si confirmée, mettre à jour les dates d'indisponibilité de l'engin
        if (statut === 'confirmee') {
            await Engin.findByIdAndUpdate(reservation.engin, {
                $push: {
                    'disponibilite.datesIndisponibles': {
                        debut: reservation.dates.debut,
                        fin: reservation.dates.fin
                    }
                }
            });
        }

        await reservation.save();

        // Envoyer les notifications
        await notifyReservation(
            { Notification },
            reservation,
            `reservation_${statut}`,
            `Réservation ${statut}`,
            `Votre réservation pour a été ${statut}`
        );

        successResponse(res, { reservation }, 200, `Réservation ${statut}`);
    } catch (error) {
        next(error);
    }
};

// ========================
// ANNULER UNE RÉSERVATION (locataire)
// ========================
exports.cancelReservation = async (req, res, next) => {
    try {
        const reservation = await Reservation.findById(req.params.id);

        if (!reservation) {
            return errorResponse(res, 'Réservation non trouvée', 404);
        }

        if (reservation.locataire.toString() !== req.user._id.toString()) {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        if (!['en_attente', 'confirmee'].includes(reservation.statut)) {
            return errorResponse(res, 'Seules les réservations en attente ou confirmées peuvent être annulées', 400);
        }

        reservation.statut = 'annulee';
        reservation.historiqueStatut.push({
            statut: 'annulee',
            utilisateur: req.user._id,
            commentaire: 'Annulée par le locataire'
        });
        await reservation.save();

        // Libérer les dates de l'engin
        await Engin.findByIdAndUpdate(reservation.engin, {
            $pull: {
                'disponibilite.datesIndisponibles': {
                    debut: reservation.dates.debut,
                    fin: reservation.dates.fin
                }
            }
        });

        // Notification
        await notifyReservation(
            { Notification },
            reservation,
            'reservation_annulee',
            'Réservation annulée',
            'Le locataire a annulé la réservation'
        );

        successResponse(res, { reservation }, 200, 'Réservation annulée');
    } catch (error) {
        next(error);
    }
};

// ========================
// STATISTIQUES DES RÉSERVATIONS (propriétaire)
// ========================
exports.getReservationStats = async (req, res, next) => {
    try {
        const stats = await Reservation.aggregate([
            { $match: { proprietaire: req.user._id } },
            {
                $group: {
                    _id: '$statut',
                    count: { $sum: 1 },
                    revenus: { $sum: '$prix.total' }
                }
            }
        ]);

        const moisDernier = new Date();
        moisDernier.setMonth(moisDernier.getMonth() - 1);

        const statsMoisDernier = await Reservation.aggregate([
            {
                $match: {
                    proprietaire: req.user._id,
                    createdAt: { $gte: moisDernier },
                    statut: { $in: ['terminee', 'active'] }
                }
            },
            {
                $group: {
                    _id: null,
                    totalRevenus: { $sum: '$prix.total' },
                    nombre: { $sum: 1 }
                }
            }
        ]);

        successResponse(res, {
            stats: stats.reduce((acc, s) => {
                acc[s._id] = { count: s.count, revenus: s.revenus };
                return acc;
            }, {}),
            moisDernier: statsMoisDernier[0] || { totalRevenus: 0, nombre: 0 }
        });
    } catch (error) {
        next(error);
    }
};
