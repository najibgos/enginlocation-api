const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { successResponse, errorResponse, cleanUpdateData, generateRandomCode } = require('../utils/helpers');

// ========================
// INSCRIPTION
// ========================
exports.register = async (req, res, next) => {
    try {
        const { nom, prenom, email, telephone, motDePasse, role } = req.body;

        // Vérifier si l'email existe déjà
        const emailExiste = await User.findOne({ email });
        if (emailExiste) {
            return errorResponse(res, 'Cet email est déjà utilisé', 400);
        }

        // Vérifier si le téléphone existe déjà
        const telExiste = await User.findOne({ telephone });
        if (telExiste) {
            return errorResponse(res, 'Ce numéro de téléphone est déjà utilisé', 400);
        }

        // Créer l'utilisateur
        const user = await User.create({
            nom,
            prenom,
            email,
            telephone,
            motDePasse,
            role: role || 'user'
        });

        // Générer le token JWT
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRE
        });

        successResponse(res, {
            token,
            user: {
                id: user._id,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email,
                telephone: user.telephone,
                role: user.role,
                photo: user.photo
            }
        }, 201, 'Inscription réussie');
    } catch (error) {
        next(error);
    }
};

// ========================
// CONNEXION
// ========================
exports.login = async (req, res, next) => {
    try {
        const { email, motDePasse } = req.body;

        // Vérifier si l'email et le mot de passe sont fournis
        if (!email || !motDePasse) {
            return errorResponse(res, 'Veuillez fournir un email et un mot de passe', 400);
        }

        // Récupérer l'utilisateur avec le mot de passe (select: false)
        const user = await User.findOne({ email }).select('+motDePasse');

        if (!user) {
            return errorResponse(res, 'Email ou mot de passe incorrect', 401);
        }

        if (!user.actif) {
            return errorResponse(res, 'Votre compte a été désactivé', 401);
        }

        // Vérifier le mot de passe
        const isMatch = await user.matchPassword(motDePasse);
        if (!isMatch) {
            return errorResponse(res, 'Email ou mot de passe incorrect', 401);
        }

        // Mettre à jour la date du dernier login
        user.dernierLogin = new Date();
        await user.save({ validateBeforeSave: false });

        // Générer le token JWT
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRE
        });

        successResponse(res, {
            token,
            user: {
                id: user._id,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email,
                telephone: user.telephone,
                role: user.role,
                photo: user.photo,
                adresse: user.adresse,
                estVerifie: user.estVerifie
            }
        }, 200, 'Connexion réussie');
    } catch (error) {
        next(error);
    }
};

// ========================
// PROFIL UTILISATEUR
// ========================
exports.getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        successResponse(res, { user });
    } catch (error) {
        next(error);
    }
};

// ========================
// METTRE À JOUR LE PROFIL
// ========================
exports.updateProfile = async (req, res, next) => {
    try {
        const fieldsToUpdate = cleanUpdateData({
            nom: req.body.nom,
            prenom: req.body.prenom,
            telephone: req.body.telephone,
            photo: req.body.photo,
            adresse: req.body.adresse,
            preferences: req.body.preferences
        });

        // Vérifier si l'email est changé et s'il est unique
        if (req.body.email && req.body.email !== req.user.email) {
            const emailExiste = await User.findOne({ email: req.body.email });
            if (emailExiste) {
                return errorResponse(res, 'Cet email est déjà utilisé', 400);
            }
            fieldsToUpdate.email = req.body.email;
        }

        const user = await User.findByIdAndUpdate(req.user._id, fieldsToUpdate, {
            new: true,
            runValidators: true
        });

        successResponse(res, { user }, 200, 'Profil mis à jour');
    } catch (error) {
        next(error);
    }
};

// ========================
// CHANGER LE MOT DE PASSE
// ========================
exports.changePassword = async (req, res, next) => {
    try {
        const { ancienMotDePasse, nouveauMotDePasse } = req.body;

        const user = await User.findById(req.user._id).select('+motDePasse');

        // Vérifier l'ancien mot de passe
        if (!(await user.matchPassword(ancienMotDePasse))) {
            return errorResponse(res, 'Ancien mot de passe incorrect', 401);
        }

        user.motDePasse = nouveauMotDePasse;
        await user.save();

        successResponse(res, null, 200, 'Mot de passe changé avec succès');
    } catch (error) {
        next(error);
    }
};

// ========================
// DEMANDER À DEVENIR PROPRIÉTAIRE
// ========================
exports.becomeOwner = async (req, res, next) => {
    try {
        if (req.user.role === 'owner') {
            return errorResponse(res, 'Vous êtes déjà propriétaire', 400);
        }

        const { nomEntreprise, numeroSIRET, rib, documentVerification, description } = req.body;

        const user = await User.findByIdAndUpdate(req.user._id, {
            role: 'owner',
            informationsProprietaire: {
                nomEntreprise: nomEntreprise || '',
                numeroSIRET: numeroSIRET || '',
                rib: rib || '',
                documentVerification: documentVerification || '',
                description: description || '',
                statut: 'en_attente',
                dateValidation: null
            }
        }, { new: true, runValidators: true });

        successResponse(res, { user }, 200, 'Demande de compte propriétaire envoyée. En attente de validation.');
    } catch (error) {
        next(error);
    }
};

// ========================
// MOT DE PASSE OUBLIÉ
// ========================
exports.forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return errorResponse(res, 'Aucun compte trouvé avec cet email', 404);
        }

        // Générer un token de reset
        const resetToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
            expiresIn: '1h'
        });

        user.tokenResetMotDePasse = resetToken;
        user.dateExpirationResetMotDePasse = new Date(Date.now() + 3600000); // 1 heure
        await user.save({ validateBeforeSave: false });

        // TODO: Envoyer l'email de reset
        // await sendResetPasswordEmail(user.email, resetToken);

        successResponse(res, { token: resetToken }, 200, 'Email de réinitialisation envoyé');
    } catch (error) {
        next(error);
    }
};

// ========================
// RÉINITIALISER LE MOT DE PASSE
// ========================
exports.resetPassword = async (req, res, next) => {
    try {
        const { token, nouveauMotDePasse } = req.body;

        // Vérifier le token
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            return errorResponse(res, 'Token invalide ou expiré', 400);
        }

        const user = await User.findOne({
            _id: decoded.id,
            tokenResetMotDePasse: token,
            dateExpirationResetMotDePasse: { $gt: Date.now() }
        });

        if (!user) {
            return errorResponse(res, 'Token invalide ou expiré', 400);
        }

        user.motDePasse = nouveauMotDePasse;
        user.tokenResetMotDePasse = undefined;
        user.dateExpirationResetMotDePasse = undefined;
        await user.save();

        // Générer un nouveau token de session
        const newToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRE
        });

        successResponse(res, { token: newToken }, 200, 'Mot de passe réinitialisé avec succès');
    } catch (error) {
        next(error);
    }
};
