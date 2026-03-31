const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware de protection - Vérifie le token JWT
const protect = async (req, res, next) => {
    let token;

    try {
        // Vérifier si le header Authorization contient un Bearer token
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Accès non autorisé - Token manquant'
            });
        }

        // Vérifier le token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Récupérer l'utilisateur sans le mot de passe
        req.user = await User.findById(decoded.id);

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Utilisateur non trouvé'
            });
        }

        if (!req.user.actif) {
            return res.status(401).json({
                success: false,
                message: 'Compte désactivé'
            });
        }

        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Token invalide'
            });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token expiré'
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Erreur serveur'
        });
    }
};

// Middleware d'autorisation par rôle
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Accès non autorisé'
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Rôle non autorisé. Rôle requis: ${roles.join(', ')}`
            });
        }

        next();
    };
};

// Middleware optionnel - vérifie le token si présent
const optionalAuth = async (req, res, next) => {
    let token;

    try {
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = await User.findById(decoded.id);
        }
    } catch (error) {
        req.user = null;
    }
    next();
};

module.exports = { protect, authorize, optionalAuth };
