require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Connexion à la base de données
connectDB();

// Initialisation de l'app
const app = express();
const server = http.createServer(app);

// Configuration Socket.io avec CORS
const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:3000',
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        credentials: true
    },
    transports: ['websocket', 'polling']
});

// Rendre io accessible globalement
app.set('io', io);

// ========================
// MIDDLEWARES
// ========================
app.use(helmet());
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Fichiers statiques (uploads)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ========================
// ROUTES
// ========================
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/engins', require('./routes/enginRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));

// Route de santé
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: `${process.env.APP_NAME || 'EnginLocation API'} est opérationnelle`,
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
    });
});

// Route racine
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Bienvenue sur l\'API EnginLocation',
        version: '1.0.0',
        documentation: '/api/health',
        endpoints: {
            auth: '/api/auth',
            engins: '/api/engins',
            reservations: '/api/reservations',
            payments: '/api/payments',
            reviews: '/api/reviews',
            notifications: '/api/notifications',
            categories: '/api/categories'
        }
    });
});

// ========================
// SOCKET.IO - Notifications temps réel
// ========================
io.on('connection', (socket) => {
    console.log(`✅ Client connecté: ${socket.id}`);

    // Rejoindre le canal de notifications d'un utilisateur
    socket.on('join', (userId) => {
        socket.join(`user_${userId}`);
        console.log(`👤 Utilisateur ${userId} rejoint sa room`);
    });

    // Quitter le canal
    socket.on('leave', (userId) => {
        socket.leave(`user_${userId}`);
    });

    // Déconnexion
    socket.on('disconnect', () => {
        console.log(`❌ Client déconnecté: ${socket.id}`);
    });

    // Gestion des erreurs
    socket.on('error', (error) => {
        console.error(`⚠️ Erreur socket: ${error.message}`);
    });
});

// Fonction pour obtenir l'instance IO
const getIO = () => io;

// ========================
// GESTION D'ERREURS
// ========================
app.use(notFound);
app.use(errorHandler);

// ========================
// DÉMARRAGE DU SERVEUR
// ========================
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`
  ╔════════════════════════════════════════════╗
  ║     🚀 EnginLocation API Server            ║
  ║     Port: ${PORT}                            ║
  ║     Env: ${process.env.NODE_ENV || 'development'}                    ║
  ║     URL: http://localhost:${PORT}             ║
  ╚════════════════════════════════════════════╝
    `);
});

// Gestion des erreurs non capturées
process.on('unhandledRejection', (err) => {
    console.error(`❌ Erreur non capturée: ${err.message}`);
    server.close(() => process.exit(1));
});

process.on('SIGTERM', () => {
    console.log('🛑 Signal SIGTERM reçu. Arrêt du serveur...');
    server.close(() => {
        console.log('✅ Serveur arrêté');
        process.exit(0);
    });
});

module.exports = { app, server, getIO };
