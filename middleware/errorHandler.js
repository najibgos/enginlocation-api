const AppError = require('../utils/helpers').AppError;

// Gestionnaire d'erreurs global
const errorHandler = (err, req, res, next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    // En développement, renvoyer plus de détails
    if (process.env.NODE_ENV === 'development') {
        return res.status(err.statusCode).json({
            success: false,
            status: err.status,
            message: err.message,
            stack: err.stack,
            errors: err.errors
        });
    }

    // En production, cacher les détails sensibles
    // Erreurs de validation Mongoose
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({
            success: false,
            message: 'Erreur de validation',
            erreurs: errors
        });
    }

    // Erreur de doublon (duplicate key)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        return res.status(400).json({
            success: false,
            message: `La valeur "${err.keyValue[field]}" est déjà utilisée pour le champ "${field}"`
        });
    }

    // Erreur ObjectId invalide
    if (err.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: `Valeur invalide pour ${err.path}: ${err.value}`
        });
    }

    // Erreur JWT
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            message: 'Token invalide'
        });
    }

    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            message: 'Token expiré'
        });
    }

    // Erreur par défaut en production
    res.status(err.statusCode).json({
        success: false,
        status: err.status,
        message: err.statusCode === 500 ? 'Erreur interne du serveur' : err.message
    });
};

// Middleware 404 - Route non trouvée
const notFound = (req, res, next) => {
    const error = new AppError(`Route non trouvée - ${req.originalUrl}`, 404);
    next(error);
};

module.exports = { errorHandler, notFound };
