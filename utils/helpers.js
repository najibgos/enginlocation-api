// Classe utilitaire pour les erreurs personnalisées
class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.status = `${statusCode}`.startsWith('4') ? 'error' : 'fail';
        this.isOperational = true;

        Error.captureStackTrace(this, this.constructor);
    }
}

// Réponse de succès standardisée
const successResponse = (res, data, statusCode = 200, message = 'Succès') => {
    return res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

// Réponse d'erreur standardisée
const errorResponse = (res, message, statusCode = 400, errors = null) => {
    const response = {
        success: false,
        message
    };
    if (errors) response.erreurs = errors;
    return res.status(statusCode).json(response);
};

// Réponse paginée
const paginatedResponse = (res, data, page, limit, total) => {
    return res.status(200).json({
        success: true,
        data: data,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
};

// Calculer la distance entre deux points GPS (Haversine)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Rayon de la Terre en km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
};

const toRad = (deg) => deg * (Math.PI / 180);

// Calculer les frais de service
const calculerFraisService = (montant) => {
    const pourcentage = parseFloat(process.env.FRAIS_SERVICE_POURCENTAGE) || 10;
    return Math.round(montant * (pourcentage / 100) * 100) / 100;
};

// Calculer la caution minimum
const calculerCaution = (prixJour) => {
    const pourcentage = parseFloat(process.env.CAUTION_MINIMUM_POURCENTAGE) || 20;
    return Math.round(prixJour * (pourcentage / 100) * 100) / 100;
};

// Calculer les coûts de livraison
const calculerLivraison = (distance, coutParKm) => {
    const cout = distance * (coutParKm || 5);
    return Math.round(cout * 100) / 100;
};

// Formater un prix
const formaterPrix = (montant, devise = 'MAD') => {
    return `${montant.toFixed(2)} ${devise}`;
};

// Nettoyer les données pour la mise à jour partielle
const cleanUpdateData = (obj) => {
    const cleaned = {};
    Object.keys(obj).forEach(key => {
        if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
            cleaned[key] = obj[key];
        }
    });
    return cleaned;
};

// Générer un code aléatoire
const generateRandomCode = (length = 6) => {
    return Math.random().toString(36).substring(2, 2 + length).toUpperCase();
};

module.exports = {
    AppError,
    successResponse,
    errorResponse,
    paginatedResponse,
    calculateDistance,
    calculerFraisService,
    calculerCaution,
    calculerLivraison,
    formaterPrix,
    cleanUpdateData,
    generateRandomCode
};
