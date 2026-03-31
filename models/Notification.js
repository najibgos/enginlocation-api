const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    destinataire: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Le destinataire est requis']
    },
    expediteur: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    type: {
        type: String,
        enum: [
            'reservation_en_attente',
            'reservation_confirmee',
            'reservation_refusee',
            'reservation_annulee',
            'reservation_active',
            'reservation_terminee',
            'paiement_reussi',
            'paiement_echoue',
            'paiement_rembourse',
            'nouvel_avis',
            'reponse_avis',
            'avis_signalee',
            'engin_approuve',
            'engin_refuse',
            'compte_verifie',
            'promotions',
            'systeme'
        ],
        required: true
    },
    titre: {
        type: String,
        required: [true, 'Le titre est requis']
    },
    message: {
        type: String,
        required: [true, 'Le message est requis']
    },
    donnees: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    },
    estLue: {
        type: Boolean,
        default: false
    },
    dateLecture: {
        type: Date
    }
}, {
    timestamps: true
});

notificationSchema.index({ destinataire: 1, estLue: 1 });
notificationSchema.index({ destinataire: 1, createdAt: -1 });
notificationSchema.index({ type: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
