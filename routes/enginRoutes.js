const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { uploadMultiple, uploadToCloudinary } = require('../middleware/upload');
const enginController = require('../controllers/enginController');

// Routes publiques
router.get('/', enginController.getAllEngins);
router.get('/popular', enginController.getPopularEngins);
router.get('/new', enginController.getNewEngins);
router.get('/search', enginController.searchEngins);
router.get('/:id', enginController.getEnginById);

// Routes protégées - Propriétaire
router.post('/',
    protect,
    authorize('owner', 'admin'),
    uploadMultiple,
    uploadToCloudinary,
    enginController.createEngin
);

router.put('/:id',
    protect,
    authorize('owner', 'admin'),
    uploadMultiple,
    uploadToCloudinary,
    enginController.updateEngin
);

router.delete('/:id',
    protect,
    authorize('owner', 'admin'),
    enginController.deleteEngin
);

router.get('/my/engins',
    protect,
    authorize('owner', 'admin'),
    enginController.getMyEngins
);

module.exports = router;
