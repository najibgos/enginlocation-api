const Category = require('../models/Category');
const { successResponse, errorResponse } = require('../utils/helpers');

// ========================
// TOUTES LES CATÉGORIES
// ========================
exports.getAllCategories = async (req, res, next) => {
    try {
        const categories = await Category.find({ estActive: true })
            .sort({ nom: 1 });

        successResponse(res, { categories });
    } catch (error) {
        next(error);
    }
};

// ========================
// CATÉGORIE PAR ID
// ========================
exports.getCategoryById = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return errorResponse(res, 'Catégorie non trouvée', 404);
        }
        successResponse(res, { category });
    } catch (error) {
        next(error);
    }
};

// ========================
// CRÉER UNE CATÉGORIE (admin)
// ========================
exports.createCategory = async (req, res, next) => {
    try {
        const { nom, description, image, icon, couleur, sousCategories } = req.body;

        const categoryExists = await Category.findOne({ nom });
        if (categoryExists) {
            return errorResponse(res, 'Cette catégorie existe déjà', 400);
        }

        const category = await Category.create({
            nom,
            description: description || '',
            image: image || '',
            icon: icon || '',
            couleur: couleur || '#FF6B35',
            sousCategories: sousCategories || []
        });

        successResponse(res, { category }, 201, 'Catégorie créée');
    } catch (error) {
        next(error);
    }
};

// ========================
// MODIFIER UNE CATÉGORIE (admin)
// ========================
exports.updateCategory = async (req, res, next) => {
    try {
        const { nom, description, image, icon, couleur, sousCategories, estActive } = req.body;

        const category = await Category.findById(req.params.id);
        if (!category) {
            return errorResponse(res, 'Catégorie non trouvée', 404);
        }

        if (nom && nom !== category.nom) {
            const exists = await Category.findOne({ nom });
            if (exists) {
                return errorResponse(res, 'Cette catégorie existe déjà', 400);
            }
        }

        const updated = await Category.findByIdAndUpdate(
            req.params.id,
            { nom, description, image, icon, couleur, sousCategories, estActive },
            { new: true, runValidators: true }
        );

        successResponse(res, { category: updated }, 200, 'Catégorie mise à jour');
    } catch (error) {
        next(error);
    }
};

// ========================
// SUPPRIMER UNE CATÉGORIE (admin)
// ========================
exports.deleteCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return errorResponse(res, 'Catégorie non trouvée', 404);
        }

        if (category.nombreEngins > 0) {
            return errorResponse(res, 'Impossible de supprimer une catégorie qui contient des engins', 400);
        }

        await category.deleteOne();
        successResponse(res, null, 200, 'Catégorie supprimée');
    } catch (error) {
        next(error);
    }
};

// ========================
// CATÉGORIES POPULAIRES
// ========================
exports.getPopularCategories = async (req, res, next) => {
    try {
        const limit = parseInt(req.query.limit) || 6;
        const categories = await Category.find({ estActive: true })
            .sort({ nombreEngins: -1 })
            .limit(limit);

        successResponse(res, { categories });
    } catch (error) {
        next(error);
    }
};
