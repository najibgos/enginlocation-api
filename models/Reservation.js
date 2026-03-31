const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
    engin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Engin',
        required: [true, "L'engin est requis"]
    },
    locataire: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Le locataire est requis']
    },
    proprietaire: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Le propriétaire est requis']
    },
    dates: {
        debut: {
            type: Date,
            required: [true, 'La date de début est requise']
        },
        fin: {
            type: Date,
            required: [true, 'La date de fin est requise']
        }
    },
    duree: {
        type: Number,
        required: true
    },
    prix: {
        prixUnitaire: {
            type: Number,
            required: true
        },
        quantite: {
            type: Number,
            default: 1
        },
        sousTotal: {
            type: Number,
            required: true
        },
        fraisLivraison: {
            type: Number,
            default: 0
        },
        fraisService: {
            type: Number,
            required: true
        },
        caution: {
            type: Number,
            default: 0
        },
        total: {
            type: Number,
            required: true
        },
        devise: {
            type: String,
            default: 'MAD'
        }
    },
    statut: {
        type: String,
        enum: ['en_attente', 'confirmee', 'active', 'terminee', 'annulee', 'refusee'],
        default: 'en_attente'
    },
    livraison: {
        type: {
            type: String,
            enum: ['retrait', 'livraison'],
            default: 'retrait'
        },
        adresseLivraison: { type: String, default: '' },
        coordonneesLivraison: {
            lat: { type: Number },
            lng: { type: Number }
        },
        cout: { type: Number, default: 0 }
    },
    messageLocataire: {
        type: String,
        default: '',
        maxlength: [500, 'Le message ne peut pas dépasser 500 caractères']
    },
    reponseProprietaire: {
        type: String,
        default: ''
    },
    noteMotifRefus: {
        type: String,
        default: ''
    },
    avis: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Review'
    },
    historiqueStatut: [{
        statut: {
            type: String,
            required: true
        },
        date: {
            type: Date,
            default: Date.now
        },
        commentaire: {
            type: String,
            default: ''
        },
        utilisateur: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    }]
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Index
reservationSchema.index({ engin: 1 });
reservationSchema.index({ locataire: 1 });
reservationSchema.index({ proprietaire: 1 });
reservationSchema.index({ statut: 1 });
reservationSchema.index({ 'dates.debut': 1, 'dates.fin': 1 });

// Validation : date de fin > date de début
reservationSchema.pre('validate', function(next) {
    if (this.dates.fin <= this.dates.debut) {
        this.invalidate('dates.fin', 'La date de fin doit être après la date de début');
    }
    next();
});

// Calcul de la durée en jours
reservationSchema.pre('save', function(next) {
    if (this.dates.debut && this.dates.fin) {
        const diffMs = this.dates.fin - this.dates.debut;
        this.duree = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    }
    next();
});

module.exports = mongoose.model('Reservation', reservationSchema);
