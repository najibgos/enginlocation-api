const Notification = require('../models/Notification');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/helpers');

// ========================
// MES NOTIFICATIONS
// ========================
exports.getMyNotifications = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const filters = { destinataire: req.user._id };
        if (req.query.type) filters.type = req.query.type;
        if (req.query.estLue !== undefined) filters.estLue = req.query.estLue === 'true';

        const notifications = await Notification.find(filters)
            .populate('expediteur', 'nom prenom photo')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Notification.countDocuments(filters);
        const nonLues = await Notification.countDocuments({ destinataire: req.user._id, estLue: false });

        paginatedResponse(res, notifications, page, limit, total, nonLues);
    } catch (error) {
        next(error);
    }
};

// ========================
// MARQUER COMME LUE
// ========================
exports.markAsRead = async (req, res, next) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return errorResponse(res, 'Notification non trouvée', 404);
        }

        if (notification.destinataire.toString() !== req.user._id.toString()) {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        notification.estLue = true;
        notification.dateLecture = new Date();
        await notification.save();

        successResponse(res, { notification }, 200, 'Notification marquée comme lue');
    } catch (error) {
        next(error);
    }
};

// ========================
// MARQUER TOUTES COMME LUES
// ========================
exports.markAllAsRead = async (req, res, next) => {
    try {
        await Notification.updateMany(
            { destinataire: req.user._id, estLue: false },
            { estLue: true, dateLecture: new Date() }
        );

        successResponse(res, null, 200, 'Toutes les notifications marquées comme lues');
    } catch (error) {
        next(error);
    }
};

// ========================
// SUPPRIMER UNE NOTIFICATION
// ========================
exports.deleteNotification = async (req, res, next) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return errorResponse(res, 'Notification non trouvée', 404);
        }

        if (notification.destinataire.toString() !== req.user._id.toString()) {
            return errorResponse(res, 'Accès non autorisé', 403);
        }

        await notification.deleteOne();
        successResponse(res, null, 200, 'Notification supprimée');
    } catch (error) {
        next(error);
    }
};

// ========================
// NOMBRE DE NOTIFICATIONS NON LUES
// ========================
exports.getUnreadCount = async (req, res, next) => {
    try {
        const count = await Notification.countDocuments({
            destinataire: req.user._id,
            estLue: false
        });

        successResponse(res, { count });
    } catch (error) {
        next(error);
    }
};
