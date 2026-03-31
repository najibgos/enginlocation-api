# 🚀 EnginLocation API - Backend

API REST pour l'application de location d'engins de chantier.

## 📋 Technologies

- **Node.js** + **Express.js** - Serveur HTTP
- **MongoDB** + **Mongoose** - Base de données NoSQL
- **JWT** - Authentification stateless
- **Stripe** - Paiements sécurisés
- **Cloudinary** - Stockage d'images
- **Socket.io** - Notifications temps réel
- **Multer** - Upload de fichiers

## 🚀 Installation

\`\`\`bash
# Cloner le projet
cd enginlocation-api

# Installer les dépendances
npm install

# Configurer les variables d'environnement
cp .env.example .env
# Éditez le fichier .env avec vos clés

# Lancer le serveur en mode développement
npm run dev

# Le serveur démarre sur http://localhost:5000
\`\`\`

## 📡 Endpoints API

### Authentification
| Méthode | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Inscription |
| POST | /api/auth/login | Connexion |
| GET | /api/auth/profile | Profil (auth) |
| PUT | /api/auth/profile | Modifier profil (auth) |
| PUT | /api/auth/change-password | Changer mot de passe (auth) |
| POST | /api/auth/become-owner | Devenir propriétaire (auth) |
| POST | /api/auth/forgot-password | Mot de passe oublié |
| POST | /api/auth/reset-password | Réinitialiser mot de passe |

### Engins
| Méthode | Endpoint | Description |
|---|---|---|
| GET | /api/engins | Liste (filtres, pagination, géoloc) |
| GET | /api/engins/popular | Engins populaires |
| GET | /api/engins/new | Nouveaux engins |
| GET | /api/engins/search?q= | Recherche textuelle |
| GET | /api/engins/:id | Détail d'un engin |
| POST | /api/engins | Créer (owner) |
| PUT | /api/engins/:id | Modifier (owner) |
| DELETE | /api/engins/:id | Supprimer (owner) |
| GET | /api/engins/my/engins | Mes engins (owner) |

### Réservations
| Méthode | Endpoint | Description |
|---|---|---|
| POST | /api/reservations | Créer une réservation |
| GET | /api/reservations/my | Mes réservations |
| GET | /api/reservations/owner | Réservations reçues (owner) |
| GET | /api/reservations/stats | Statistiques (owner) |
| GET | /api/reservations/:id | Détail |
| PUT | /api/reservations/:id/status | Changer statut (owner) |
| PUT | /api/reservations/:id/cancel | Annuler (locataire) |

### Paiements
| Méthode | Endpoint | Description |
|---|---|---|
| POST | /api/payments/create-intent | Créer intention Stripe (auth) |
| POST | /api/payments/webhook | Webhook Stripe |
| GET | /api/payments/my | Historique (auth) |
| GET | /api/payments/owner/stats | Stats revenus (owner) |

### Avis
| Méthode | Endpoint | Description |
|---|---|---|
| GET | /api/reviews/engin/:id | Avis d'un engin |
| POST | /api/reviews | Ajouter un avis (auth) |
| PUT | /api/reviews/:id/reply | Répondre (owner) |
| DELETE | /api/reviews/:id | Supprimer |

### Notifications
| Méthode | Endpoint | Description |
|---|---|---|
| GET | /api/notifications | Mes notifications (auth) |
| GET | /api/notifications/unread-count | Non lues (auth) |
| PUT | /api/notifications/:id/read | Marquer lue (auth) |
| PUT | /api/notifications/read-all | Tout marquer lu (auth) |
| DELETE | /api/notifications/:id | Supprimer (auth) |

### Catégories
| Méthode | Endpoint | Description |
|---|---|---|
| GET | /api/categories | Toutes les catégories |
| GET | /api/categories/popular | Catégories populaires |
| POST | /api/categories | Créer (admin) |
| PUT | /api/categories/:id | Modifier (admin) |
| DELETE | /api/categories/:id | Supprimer (admin) |

## 🔐 Rôles

- **user** : Parcourir, réserver, payer, laisser des avis
- **owner** : Gérer ses engins, valider/refuser réservations, voir statistiques
- **admin** : Gérer les catégories, valider les comptes propriétaires

## 📂 Structure du projet

\`\`\`
enginlocation-api/
├── config/          # Configuration (DB, Stripe, Cloudinary)
├── controllers/     # Logique métier
├── middleware/      # Auth, validation, upload, erreurs
├── models/          # Modèles Mongoose
├── routes/          # Routes API
├── utils/           # Utilitaires
├── .env             # Variables d'environnement
├── server.js        # Point d'entrée
└── package.json
\`\`\`
