const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    nom: {
        type: String,
        required: [true, 'Le nom est requis'],
        trim: true,
        maxlength: [50, 'Le nom ne peut pas dépasser 50 caractères']
    },
    prenom: {
        type: String,
        required: [true, 'Le prénom est requis'],
        trim: true,
        maxlength: [50, 'Le prénom ne peut pas dépasser 50 caractères']
    },
    email: {
        type: String,
        required: [true, "L'email est requis"],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email invalide']
    },
    telephone: {
        type: String,
        required: [true, 'Le numéro de téléphone est requis'],
        trim: true,
        match: [/^[+]?[\d\s-]{8,15}$/, 'Numéro de téléphone invalide']
    },
    motDePasse: {
        type: String,
        required: [true, 'Le mot de passe est requis'],
        minlength: [6, 'Le mot de passe doit contenir au moins 6 caractères'],
        select: false // Ne pas renvoyer par défaut
    },
    photo: {
        type: String,
        default: ''
    },
    role: {
        type: String,
        enum: ['user', 'owner', 'admin'],
        default: 'user'
    },
    adresse: {
        rue: { type: String, default: '' },
        ville: { type: String, default: '' },
        codePostal: { type: String, default: '' },
        pays: { type: String, default: 'Maroc' },
        coordonnees: {
            lat: { type: Number },
            lng: { type: Number }
        }
    },
    estVerifie: {
        type: Boolean,
        default: false
    },
    actif: {
        type: Boolean,
        default: true
    },
    // Informations spécifiques aux propriétaires
    informationsProprietaire: {
        nomEntreprise: { type: String, default: '' },
        numeroSIRET: { type: String, default: '' },
        rib: { type: String, default: '' },
        documentVerification: { type: String, default: '' },
        description: { type: String, default: '' },
        dateValidation: { type: Date },
        statut: {
            type: String,
            enum: ['en_attente', 'approuve', 'refuse'],
            default: 'en_attente'
        }
    },
    // Statistiques
    statistiques: {
        nombreReservations: { type: Number, default: 0 },
        nombreAvisDonnes: { type: Number, default: 0 },
        nombreAvisRecus: { type: Number, default: 0 },
        revenusTotal: { type: Number, default: 0 }
    },
    // Préférences
    preferences: {
        langue: { type: String, default: 'fr' },
        notificationsEmail: { type: Boolean, default: true },
        notificationsPush: { type: Boolean, default: true }
    },
    dernierLogin: { type: Date },
    tokenResetMotDePasse: String,
    dateExpirationResetMotDePasse: Date
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Index pour la recherche
userSchema.index({ email: 1 });
userSchema.index({ 'adresse.coordonnees': '2dsphere' });
userSchema.index({ role: 1 });

// Hash du mot de passe avant sauvegarde
userSchema.pre('save', async function(next) {
    if (!this.isModified('motDePasse')) return next();
    try {
        const salt = await bcrypt.genSalt(12);
        this.motDePasse = await bcrypt.hash(this.motDePasse, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Méthode pour comparer les mots de passe
userSchema.methods.matchPassword = async function(motDePasseEntre) {
    return await bcrypt.compare(motDePasseEntre, this.motDePasse);
};

// Méthode pour générer le token JWT
userSchema.methods.generateToken = function() {
    return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE
    });
};

// Virtual pour le nom complet
userSchema.virtual('nomComplet').get(function() {
    return `${this.prenom} ${this.nom}`;
});

// Supprimer le mot de passe de la sortie JSON
userSchema.methods.toJSON = function() {
    const obj = this.toObject();
    delete obj.motDePasse;
    delete obj.tokenResetMotDePasse;
    delete obj.dateExpirationResetMotDePasse;
    return obj;
};

module.exports = mongoose.model('User', userSchema);
