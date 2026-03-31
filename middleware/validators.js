const AppError = require('../utils/helpers').AppError;

// Middleware de validation
const validate = (schema) => {
    return (req, res, next) => {
        const { error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });

        if (error) {
            const errors = error.details.map(detail => ({
                champ: detail.path.join('.'),
                message: detail.message
            }));
            return res.status(400).json({
                success: false,
                message: 'Erreur de validation',
                erreurs: errors
            });
        }

        next();
    };
};

// Vérifier que l'utilisateur est propriétaire de la ressource
const checkOwnership = (model) => {
    return async (req, res, next) => {
        try {
            const resource = await model.findById(req.params.id);

            if (!resource) {
                return res.status(404).json({
                    success: false,
                    message: 'Ressource non trouvée'
                });
            }

            // Vérifier si l'utilisateur est propriétaire ou admin
            const proprietaireId = resource.proprietaire || resource.utilisateur;
            if (proprietaireId && proprietaireId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'Vous n\'êtes pas autorisé à modifier cette ressource'
                });
            }

            req.resource = resource;
            next();
        } catch (error) {
            next(new AppError('Erreur serveur', 500));
        }
    };
};

module.exports = { validate, checkOwnership };
