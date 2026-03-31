/**
 * Script de seed pour peupler la base de données avec des données de test
 * Usage: node scripts/seed.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Importer les modèles
const User = require('../models/User');
const Category = require('../models/Category');
const Engin = require('../models/Engin');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/enginlocation';

// Données de test
const seedCategories = [
    { nom: 'Pelleteuses', description: 'Pelleteuses et excavatrices pour terrassement', icon: '🚜', couleur: '#FF6B35' },
    { nom: 'Bulldozers', description: 'Bulldozers et bouteurs pour nivellement', icon: '🚧', couleur: '#2ECC71' },
    { nom: 'Grues', description: 'Grues et appareils de levage', icon: '🏗️', couleur: '#3498DB' },
    { nom: 'Compacteurs', description: 'Compacteurs et rouleaux compresseurs', icon: '⚙️', couleur: '#9B59B6' },
    { nom: 'Béton', description: 'Équipements pour le coulage et le traitement du béton', icon: '🧱', couleur: '#E74C3C' },
    { nom: 'Générateurs', description: 'Groupes électrogènes et compresseurs', icon: '⚡', couleur: '#F39C12' },
    { nom: 'Échafaudages', description: 'Échafaudages et équipements de hauteur', icon: '🪜', couleur: '#1ABC9C' },
    { nom: 'Camions', description: 'Camions et véhicules de chantier', icon: '🚛', couleur: '#34495E' }
];

const seedUsers = [
    {
        nom: 'Dupont',
        prenom: 'Jean',
        email: 'user@test.com',
        telephone: '+212600000001',
        motDePasse: 'password123',
        role: 'user',
        adresse: { ville: 'Casablanca', coordonnees: { lat: 33.5731, lng: -7.5898 } }
    },
    {
        nom: 'El Amrani',
        prenom: 'Mohammed',
        email: 'owner@test.com',
        telephone: '+212600000002',
        motDePasse: 'password123',
        role: 'owner',
        adresse: { ville: 'Rabat', coordonnees: { lat: 34.0209, lng: -6.8417 } },
        informationsProprietaire: {
            nomEntreprise: 'LocationExpress',
            numeroSIRET: '12345678900001',
            statut: 'approuve',
            dateValidation: new Date(),
            description: 'Entreprise de location d\'engins depuis 10 ans'
        }
    },
    {
        nom: 'Admin',
        prenom: 'System',
        email: 'admin@test.com',
        telephone: '+212600000000',
        motDePasse: 'admin123',
        role: 'admin'
    }
];

const seedEngins = [
    {
        titre: 'Pelleteuse CAT 320',
        description: 'Pelleteuse hydraulique Caterpillar 320 de 20 tonnes, idéale pour les travaux de terrassement. Équipée d\'un bras long et d\'un godet de 1m³. Faible taux d\'heures, entretien régulier.',
        prixJour: 3500,
        prixHeure: 500,
        etat: 'tres_bon',
        caracteristiques: { marque: 'Caterpillar', modele: '320D', annee: 2021, puissance: '121 CV', poids: 20000, energie: 'diesel' },
        localisation: { ville: 'Casablanca', adresse: 'Zone industrielle, Casablanca', coordonnees: { lat: 33.5731, lng: -7.5898 }, rayonLivraison: 50, coutLivraisonParKm: 5 },
        categorie: 'Pelleteuses'
    },
    {
        titre: 'Grue mobile Liebherr LTM 1055',
        description: 'Grue mobile sur camion Liebherr de 55 tonnes de capacité. Parfaite pour la construction et les grands chantiers. Flèche télescopique de 40m.',
        prixJour: 8000,
        prixHeure: 1200,
        etat: 'bon',
        caracteristiques: { marque: 'Liebherr', modele: 'LTM 1055-3.2', annee: 2019, puissance: '240 CV', poids: 36000, energie: 'diesel' },
        localisation: { ville: 'Rabat', adresse: 'Port de Rabat', coordonnees: { lat: 34.0209, lng: -6.8417 }, rayonLivraison: 100, coutLivraisonParKm: 8 },
        categorie: 'Grues'
    },
    {
        titre: 'Bulldozer Komatsu D65',
        description: 'Bulldozer Komatsu D65 de 20 tonnes pour nivellement et terrassement. Équipé d\'une lame en U et d\'un ripper arrière. Très bon état général.',
        prixJour: 4500,
        etat: 'bon',
        caracteristiques: { marque: 'Komatsu', modele: 'D65EX-16', annee: 2020, puissance: '217 CV', poids: 20000, energie: 'diesel' },
        localisation: { ville: 'Marrakech', adresse: 'Zone industrielle Sidi Ghanem', coordonnees: { lat: 31.6295, lng: -7.9811 }, rayonLivraison: 60, coutLivraisonParKm: 6 },
        categorie: 'Bulldozers'
    },
    {
        titre: 'Groupe électrogène 100 KVA',
        description: 'Groupe électrogène silencieux de 100 KVA, idéal pour alimenter les chantiers. Faible consommation de carburant, démarrage automatique.',
        prixJour: 1500,
        prixHeure: 200,
        etat: 'neuf',
        caracteristiques: { marque: 'FG Wilson', modele: 'P100-1', annee: 2023, puissance: '100 KVA', energie: 'diesel' },
        localisation: { ville: 'Tanger', adresse: 'Zone franche Tanger', coordonnees: { lat: 35.7595, lng: -5.8340 }, rayonLivraison: 40, coutLivraisonParKm: 4 },
        categorie: 'Générateurs'
    },
    {
        titre: 'Rouleau compresseur BOMAG BW 211',
        description: 'Rouleau compresseur vibrant de 11 tonnes pour compactage. Idéal pour les routes et fondations. Largeur de travail de 2.1m.',
        prixJour: 2800,
        etat: 'tres_bon',
        caracteristiques: { marque: 'BOMAG', modele: 'BW 211D-5', annee: 2022, puissance: '130 CV', poids: 11000, energie: 'diesel' },
        localisation: { ville: 'Fès', adresse: 'Zone industrielle Aïn Sebaa', coordonnees: { lat: 34.0181, lng: -5.0078 }, rayonLivraison: 70, coutLivraisonParKm: 5 },
        categorie: 'Compacteurs'
    },
    {
        titre: 'Camion benne Mercedes Actros',
        description: 'Camion benne 6x4 Mercedes Actros de 26 tonnes. Capacité de chargement de 16m³. Idéal pour le transport de matériaux sur chantier.',
        prixJour: 3000,
        prixHeure: 400,
        etat: 'bon',
        caracteristiques: { marque: 'Mercedes-Benz', modele: 'Actros 3241', annee: 2020, puissance: '408 CV', poids: 26000, energie: 'diesel' },
        localisation: { ville: 'Casablanca', adresse: 'Zone industrielle Moulay Rachid', coordonnees: { lat: 33.5500, lng: -7.5900 }, rayonLivraison: 80, coutLivraisonParKm: 7 },
        categorie: 'Camions'
    }
];

// Fonction principale de seed
const seedDatabase = async () => {
    try {
        console.log('🌱 Début du seed de la base de données...');

        // Connexion à MongoDB
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connecté à MongoDB');

        // Nettoyer les collections existantes
        await User.deleteMany({});
        await Category.deleteMany({});
        await Engin.deleteMany({});
        console.log('🗑️  Anciennes données supprimées');

        // Créer les catégories
        const categories = await Category.insertMany(seedCategories);
        console.log(`✅ ${categories.length} catégories créées`);

        // Créer les utilisateurs
        const users = await User.insertMany(seedUsers);
        console.log(`✅ ${users.length} utilisateurs créés`);

        // Trouver le propriétaire
        const owner = users.find(u => u.role === 'owner');

        // Créer les engins avec les vrais IDs
        const enginsData = seedEngins.map(engin => {
            const cat = categories.find(c => c.nom === engin.categorie);
            return {
                ...engin,
                categorie: cat._id,
                proprietaire: owner._id,
                photos: [
                    'https://res.cloudinary.com/demo/image/upload/sample.jpg',
                    'https://res.cloudinary.com/demo/image/upload/sample2.jpg'
                ],
                caution: Math.round(engin.prixJour * 0.2)
            };
        });

        const engins = await Engin.insertMany(enginsData);
        console.log(`✅ ${engins.length} engins créés`);

        // Mettre à jour le compteur de catégories
        for (const engin of engins) {
            await Category.findByIdAndUpdate(engin.categorie, { $inc: { nombreEngins: 1 } });
        }

        console.log('');
        console.log('═══════════════════════════════════════');
        console.log('  ✅ Seed terminé avec succès !');
        console.log('═══════════════════════════════════════');
        console.log('');
        console.log('  📧 Comptes de test :');
        console.log('  ─────────────────────────────────────');
        console.log('  Utilisateur : user@test.com / password123');
        console.log('  Propriétaire: owner@test.com / password123');
        console.log('  Admin       : admin@test.com / admin123');
        console.log('');

        process.exit(0);
    } catch (error) {
        console.error('❌ Erreur lors du seed:', error);
        process.exit(1);
    }
};

seedDatabase();
