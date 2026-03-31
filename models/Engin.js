const mongoose = require('mongoose');

const enginSchema = new mongoose.Schema({
    titre: {
        type: String,
        required: [true, 'Le titre est requis'],
        trim: true,
        maxlength: [100, 'Le titre ne peut pas dépasser 100 caractères']
    },
    description: {
        type: String,
        required: [true, 'La description est requise'],
        minlength: [20, 'La description doit contenir au moins 20 caractères'],
        maxlength: [2000, 'La description ne peut pas dépasser 2000 caractères']
    },
    categorie: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        required: [true, 'La catégorie est requise']
    },
    photos: [{
        type: String,
        required: true
    }],
    prixJour: {
        type: Number,
        required: [true, 'Le prix par jour est requis'],
        min: [0, 'Le prix ne peut pas être négatif']
    },
    prixHeure: {
        type: Number,
        min: [0, 'Le prix ne peut pas être négatif'],
        default: 0
    },
    prixSemaine: {
        type: Number,
        min: [0, 'Le prix ne peut pas être négatif'],
        default: 0
    },
    prixMois: {
        type: Number,
        min: [0, 'Le prix ne peut pas être négatif'],
        default: 0
    },
    caution: {
        type: Number,
        default: 0,
        min: [0, 'La caution ne peut pas être négative']
    },
    etat: {
        type: String,
        enum: ['neuf', 'tres_bon', 'bon', 'correct', 'usage'],
        default: 'bon'
    },
    caracteristiques: {
        marque: { type: String, default: '' },
        modele: { type: String, default: '' },
        annee: { type: Number },
        puissance: { type: String, default: '' },
        poids: { type: Number },
        capacite: { type: String, default: '' },
        numeroSerie: { type: String, default: '' },
        energie: { type: String, enum: ['diesel', 'essence', 'electrique', 'hybride', 'autre'], default: 'diesel' }
    },
    disponibilite: {
        estDisponible: { type: Boolean, default: true },
        datesIndisponibles: [{
            debut: { type: Date },
            fin: { type: Date }
        }]
    },
    localisation: {
        adresse: { type: String, default: '' },
        ville: { type: String, required: [true, 'La ville est requise'] },
        codePostal: { type: String, default: '' },
        coordonnees: {
            lat: { type: Number, required: [true, 'La latitude est requise'] },
            lng: { type: Number, required: [true, 'La longitude est requise'] }
        },
        rayonLivraison: { type: Number, default: 50 }, // en km
        livGratuite: { type: Boolean, default: false },
        coutLivraisonParKm: { type: Number, default: 5 } // MAD par km
    },
    proprietaire: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Le propriétaire est requis']
    },
    noteMoyenne: {
        type: Number,
        default: 0,
        min: [0, 'La note ne peut pas être négative'],
        max: [5, 'La note ne peut pas dépasser 5']
    },
    nombreAvis: {
        type: Number,
        default: 0
    },
    nombreVues: {
        type: Number,
        default: 0
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'en_revision', 'supprime'],
        default: 'actif'
    },
    optionsLivraison: {
        retrait: { type: Boolean, default: true },
        livraison: { type: Boolean, default: true }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Index géospatial pour la recherche par proximité
enginSchema.index({ 'localisation.coordonnees': '2dsphere' });
enginSchema.index({ categorie: 1 });
enginSchema.index({ proprietaire: 1 });
enginSchema.index({ statut: 1 });
enginSchema.index({ prixJour: 1 });
enginSchema.index({ 'disponibilite.estDisponible': 1 });
enginSchema.index({ titre: 'text', description: 'text' });

// Virtual pour les avis (population)
enginSchema.virtual('avis', {
    ref: 'Review',
    localField: '_id',
    foreignField: 'engin'
});

module.exports = mongoose.model('Engin', enginSchema);
