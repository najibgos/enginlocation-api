const Engin = require('../models/Engin');
const Category = require('../models/Category');
const Review = require('../models/Review');
const { successResponse, errorResponse, paginatedResponse, calculerCaution } = require('../utils/helpers');
const { buildEnginFilters, buildSort, buildGeoQuery, calculateDistance } = require('../utils/geolocation');

// ========================
// LISTE DES ENGINS (avec filtres et pagination)
// ========================
exports.getAllEngins = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        // Construire les filtres
        let filters = buildEnginFilters(req.query);

        // Recherche géospatiale
        if (req.query.lat && req.query.lng && req.query.radius) {
            const geoQuery = buildGeoQuery(
                parseFloat(req.query.lat),
                parseFloat(req.query.lng),
                parseFloat(req.query.radius)
            );
            filters = { ...filters, ...geoQuery };
        }

        // Construire le tri
        const sort = buildSort(req.query.sort);

        // Exécuter la requête
        const engins = await Engin.find(filters)
            .populate('categorie', 'nom image')
            .populate('proprietaire', 'nom prenom photo telephone')
            .sort(sort)
            .skip(skip)
            .limit(limit);

        // Compter le total
        const total = await Engin.countDocuments(filters);

        // Ajouter la distance si recherche géospatiale
        let enginsWithDistance = engins;
        if (req.query.lat && req.query.lng) {
            enginsWithDistance = engins.map(engin => {
                const enginObj = engin.toObject();
                enginObj.distance = calculateDistance(
                    parseFloat(req.query.lat),
                    parseFloat(req.query.lng),
                    engin.localisation.coordonnees.lat,
                    engin.localisation.coordonnees.lng
                );
                return enginObj;
            });
        }

        paginatedResponse(res, enginsWithDistance, page, limit, total);
    } catch (error) {
        next(error);
    }
};

// ========================
// DÉTAIL D'UN ENGIN
// ========================
exports.getEnginById = async (req, res, next) => {
    try {
        const engin = await Engin.findById(req.params.id)
            .populate('categorie', 'nom description image')
            .populate('proprietaire', 'nom prenom photo telephone adresse moyenneAvis');

        if (!engin) {
            return errorResponse(res, 'Engin non trouvé', 404);
        }

        // Incrémenter le compteur de vues
        engin.nombreVues += 1;
        await engin.save({ validateBeforeSave: false });

        // Récupérer les avis
        const avis = await Review.find({ engin: engin._id })
            .populate('utilisateur', 'nom prenom photo')
            .sort({ createdAt: -1 })
            .limit(5);

        successResponse(res, { engin, avis });
    } catch (error) {
        next(error);
    }
};

// ========================
// CRÉER UN ENGIN (Propriétaire)
// ========================
exports.createEngin = async (req, res, next) => {
    try {
        const enginData = {
            ...req.body,
            proprietaire: req.user._id,
            caution: req.body.caution || calculerCaution(req.body.prixJour)
        };

        const engin = await Engin.create(enginData);

        // Mettre à jour le compteur de la catégorie
        await Category.findByIdAndUpdate(engin.categorie, {
            $inc: { nombreEngins: 1 }
        });

        successResponse(res, { engin }, 201, 'Engin créé avec succès');
    } catch (error) {
        next(error);
    }
};

// ========================
// MODIFIER UN ENGIN (Propriétaire)
// ========================
exports.updateEngin = async (req, res, next) => {
    try {
        let engin = await Engin.findById(req.params.id);

        if (!engin) {
            return errorResponse(res, 'Engin non trouvé', 404);
        }

        // Vérifier que l'utilisateur est le propriétaire
        if (engin.proprietaire.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return errorResponse(res, 'Vous n\'êtes pas autorisé à modifier cet engin', 403);
        }

        const fieldsToUpdate = {};
        const allowedFields = [
            'titre', 'description', 'categorie', 'photos', 'prixJour', 'prixHeure',
            'prixSemaine', 'prixMois', 'caution', 'etat', 'caracteristiques',
            'disponibilite', 'localisation', 'optionsLivraison', 'statut'
        ];

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                fieldsToUpdate[field] = req.body[field];
            }
        });

        engin = await Engin.findByIdAndUpdate(req.params.id, fieldsToUpdate, {
            new: true,
            runValidators: true
        });

        successResponse(res, { engin }, 200, 'Engin mis à jour');
    } catch (error) {
        next(error);
    }
};

// ========================
// SUPPRIMER UN ENGIN (Propriétaire)
// ========================
exports.deleteEngin = async (req, res, next) => {
    try {
        const engin = await Engin.findById(req.params.id);

        if (!engin) {
            return errorResponse(res, 'Engin non trouvé', 404);
        }

        if (engin.proprietaire.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return errorResponse(res, 'Vous n\'êtes pas autorisé à supprimer cet engin', 403);
        }

        await engin.deleteOne();

        // Mettre à jour le compteur de la catégorie
        await Category.findByIdAndUpdate(engin.categorie, {
            $inc: { nombreEngins: -1 }
        });

        successResponse(res, null, 200, 'Engin supprimé');
    } catch (error) {
        next(error);
    }
};

// ========================
// ENGINS D'UN PROPRIÉTAIRE
// ========================
exports.getMyEngins = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        const filters = { proprietaire: req.user._id };
        if (req.query.statut) filters.statut = req.query.statut;

        const engins = await Engin.find(filters)
            .populate('categorie', 'nom')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Engin.countDocuments(filters);

        paginatedResponse(res, engins, page, limit, total);
    } catch (error) {
        next(error);
    }
};

// ========================
// ENGINS POPULAIRES
// ========================
exports.getPopularEngins = async (req, res, next) => {
    try {
        const limit = parseInt(req.query.limit) || 6;
        const engins = await Engin.find({ statut: 'actif', 'disponibilite.estDisponible': true })
            .populate('categorie', 'nom image')
            .populate('proprietaire', 'nom prenom photo')
            .sort({ nombreVues: -1, noteMoyenne: -1 })
            .limit(limit);

        successResponse(res, { engins });
    } catch (error) {
        next(error);
    }
};

// ========================
// ENGINS NOUVEAUX
// ========================
exports.getNewEngins = async (req, res, next) => {
    try {
        const limit = parseInt(req.query.limit) || 6;
        const engins = await Engin.find({ statut: 'actif', 'disponibilite.estDisponible': true })
            .populate('categorie', 'nom image')
            .populate('proprietaire', 'nom prenom photo')
            .sort({ createdAt: -1 })
            .limit(limit);

        successResponse(res, { engins });
    } catch (error) {
        next(error);
    }
};

// ========================
// RECHERCHE D'ENGINS
// ========================
exports.searchEngins = async (req, res, next) => {
    try {
        const { q } = req.query;
        if (!q || q.length < 2) {
            return errorResponse(res, 'La recherche doit contenir au moins 2 caractères', 400);
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        const engins = await Engin.find(
            { $text: { $search: q }, statut: 'actif' },
            { score: { $meta: 'textScore' } }
        )
            .populate('categorie', 'nom')
            .populate('proprietaire', 'nom prenom photo')
            .sort({ score: { $meta: 'textScore' } })
            .skip(skip)
            .limit(limit);

        const total = await Engin.countDocuments({ $text: { $search: q }, statut: 'actif' });

        paginatedResponse(res, engins, page, limit, total);
    } catch (error) {
        next(error);
    }
};
