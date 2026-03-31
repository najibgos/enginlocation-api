const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    reservation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Reservation',
        required: [true, 'La réservation est requise']
    },
    utilisateur: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    montant: {
        type: Number,
        required: [true, 'Le montant est requis'],
        min: [0, 'Le montant ne peut pas être négatif']
    },
    devise: {
        type: String,
        default: 'MAD'
    },
    methodePaiement: {
        type: String,
        enum: ['carte_bancaire', 'mobile_money', 'virement', 'especes'],
        required: true
    },
    statutPaiement: {
        type: String,
        enum: ['en_attente', 'traite', 'echoue', 'rembourse', 'partiellement_rembourse'],
        default: 'en_attente'
    },
    stripe: {
        paymentIntentId: { type: String },
        clientSecret: { type: String },
        customerId: { type: String },
        paymentMethodId: { type: String }
    },
    remboursement: {
        montant: { type: Number, default: 0 },
        stripeRefundId: { type: String },
        raison: { type: String, default: '' },
        dateRemboursement: { type: Date }
    },
    metadata: {
        type: Map,
        of: String
    },
    facture: {
        numero: { type: String, unique: true },
        url: { type: String, default: '' },
        dateEmission: { type: Date }
    }
}, {
    timestamps: true
});

paymentSchema.index({ reservation: 1 });
paymentSchema.index({ utilisateur: 1 });
paymentSchema.index({ statutPaiement: 1 });
paymentSchema.index({ 'stripe.paymentIntentId': 1 });

// Générer un numéro de facture
paymentSchema.methods.genererNumeroFacture = function() {
    const date = new Date();
    const prefix = 'FAC';
    const timestamp = date.getFullYear().toString() +
        (date.getMonth() + 1).toString().padStart(2, '0') +
        date.getDate().toString().padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.facture.numero = `${prefix}-${timestamp}-${random}`;
    this.facture.dateEmission = new Date();
    return this.facture.numero;
};

module.exports = mongoose.model('Payment', paymentSchema);
