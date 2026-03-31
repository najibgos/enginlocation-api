const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const cloudinary = require('../config/cloudinary');
const { AppError } = require('../utils/helpers');

// Stockage en mémoire (temporaire avant envoi vers Cloudinary)
const storage = multer.memoryStorage();

// Filtre de types de fichiers
const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
        cb(null, true);
    } else {
        cb(new AppError('Seuls les fichiers image (JPEG, PNG, GIF, WebP) sont acceptés', 400), false);
    }
};

// Upload d'images multiples
const uploadMultiple = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB par fichier
        files: 10 // maximum 10 fichiers
    }
}).array('photos', 10);

// Upload d'une seule image
const uploadSingle = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
}).single('photo');

// Upload de documents
const uploadDocument = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|pdf/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new AppError('Seuls les fichiers image et PDF sont acceptés', 400), false);
        }
    },
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB
    }
}).single('document');

// Middleware pour uploader vers Cloudinary
const uploadToCloudinary = async (req, res, next) => {
    try {
        if (!req.files && !req.file) {
            return next();
        }

        if (req.files) {
            // Upload multiples
            const uploadPromises = req.files.map(file => {
                return new Promise((resolve, reject) => {
                    const uploadStream = cloudinary.uploader.upload_stream(
                        {
                            folder: 'enginlocation',
                            resource_type: 'auto',
                            public_id: `engin_${crypto.randomBytes(8).toString('hex')}`,
                            quality: 'auto:good'
                        },
                        (error, result) => {
                            if (error) return reject(error);
                            resolve({
                                url: result.secure_url,
                                public_id: result.public_id,
                                width: result.width,
                                height: result.height
                            });
                        }
                    );
                    uploadStream.end(file.buffer);
                });
            });

            req.uploadedFiles = await Promise.all(uploadPromises);
            req.body.photos = req.uploadedFiles.map(f => f.url);
        }

        if (req.file) {
            const result = await new Promise((resolve, reject) => {
                const uploadStream = cloudinary.uploader.upload_stream(
                    {
                        folder: 'enginlocation',
                        resource_type: 'auto',
                        public_id: `doc_${crypto.randomBytes(8).toString('hex')}`,
                        quality: 'auto:good'
                    },
                    (error, result) => {
                        if (error) return reject(error);
                        resolve({
                            url: result.secure_url,
                            public_id: result.public_id
                        });
                    }
                );
                uploadStream.end(req.file.buffer);
            });

            req.uploadedFile = result;
            if (req.route.path.includes('profile') || req.route.path.includes('photo')) {
                req.body.photo = result.url;
            } else {
                req.body.documentVerification = result.url;
            }
        }

        next();
    } catch (error) {
        next(new AppError('Erreur lors de l\'upload du fichier', 500));
    }
};

module.exports = { uploadMultiple, uploadSingle, uploadDocument, uploadToCloudinary };
