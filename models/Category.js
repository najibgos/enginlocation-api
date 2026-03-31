const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
    nom: {
        type: String,
        required: [true, 'Le nom de la catégorie est requis'],
        unique: true,
        trim: true
    },
    description: {
        type: String,
        default: ''
    },
    image: {
        type: String,
        default: ''
    },
    icon: {
        type: String,
        default: ''
    },
    couleur: {
        type: String,
        default: '#FF6B35'
    },
    sousCategories: [{
        nom: { type: String, required: true },
        description: { type: String, default: '' }
    }],
    estActive: {
        type: Boolean,
        default: true
    },
    nombreEngins: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

categorySchema.index({ nom: 1 });

module.exports = mongoose.model('Category', categorySchema);
