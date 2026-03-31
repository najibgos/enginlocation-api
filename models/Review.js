const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    engin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Engin',
        required: [true, "L'engin est requis"]
    },
    utilisateur: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    reservation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Reservation'
    },
    note: {
        type: Number,
        required: [true, 'La note est requise'],
        min: [1, 'La note minimale est 1'],
        max: [5, 'La note maximale est 5']
    },
    titre: {
        type: String,
        trim: true,
        maxlength: [100, 'Le titre ne peut pas dépasser 100 caractères']
    },
    commentaire: {
        type: String,
        required: [true, 'Le commentaire est requis'],
        minlength: [10, 'Le commentaire doit contenir au moins 10 caractères'],
        maxlength: [1000, 'Le commentaire ne peut pas dépasser 1000 caractères']
    },
    photos: [{
        type: String
    }],
    reponseProprietaire: {
        texte: { type: String, default: '' },
        date: { type: Date }
    },
    pointsFort: [{
        type: String,
        enum: ['bon_etat', 'bon_prix', 'livraison_rapide', 'contact_agreable', 'conforme_photo', 'fiable', 'facile_utilisation']
    }],
    estSignalee: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true }
});

// Index
reviewSchema.index({ engin: 1 });
reviewSchema.index({ utilisateur: 1 });
reviewSchema.index({ reservation: 1 });
reviewSchema.index({ note: 1 });

// Un seul avis par utilisateur par engin
reviewSchema.index({ engin: 1, utilisateur: 1 }, { unique: true });

// Mettre à jour la note moyenne de l'engin après sauvegarde
reviewSchema.post('save', async function() {
    try {
        const Engin = require('./Engin');
        const stats = await this.model('Review').aggregate([
            { $match: { engin: this.engin } },
            {
                $group: {
                    _id: null,
                    noteMoyenne: { $avg: '$note' },
                    nombreAvis: { $sum: 1 }
                }
            }
        ]);
        if (stats.length > 0) {
            await Engin.findByIdAndUpdate(this.engin, {
                noteMoyenne: Math.round(stats[0].noteMoyenne * 10) / 10,
                nombreAvis: stats[0].nombreAvis
            });
        }
    } catch (error) {
        console.error('Erreur mise à jour note moyenne:', error);
    }
});

module.exports = mongoose.model('Review', reviewSchema);
