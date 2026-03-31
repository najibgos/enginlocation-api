// Calcul de distance entre deux coordonnées GPS (formule de Haversine)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Rayon de la Terre en km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
};

const toRad = (deg) => deg * (Math.PI / 180);

// Construire une requête de recherche géospatiale
const buildGeoQuery = (lat, lng, radiusKm) => {
    return {
        'localisation.coordonnees': {
            $near: {
                $geometry: {
                    type: 'Point',
                    coordinates: [lng, lat]
                },
                $maxDistance: radiusKm * 1000 // Conversion en mètres
            }
        }
    };
};

// Construire une requête de filtres multiples pour les engins
const buildEnginFilters = (query) => {
    const filters = { statut: 'actif', 'disponibilite.estDisponible': true };

    // Filtre par catégorie
    if (query.categorie) {
        filters.categorie = query.categorie;
    }

    // Filtre par prix
    if (query.prixMin) {
        filters.prixJour = { ...filters.prixJour, $gte: parseFloat(query.prixMin) };
    }
    if (query.prixMax) {
        filters.prixJour = { ...filters.prixJour, $lte: parseFloat(query.prixMax) };
    }

    // Filtre par état
    if (query.etat) {
        filters.etat = query.etat;
    }

    // Filtre par ville
    if (query.ville) {
        filters['localisation.ville'] = { $regex: query.ville, $options: 'i' };
    }

    // Filtre par marque
    if (query.marque) {
        filters['caracteristiques.marque'] = { $regex: query.marque, $options: 'i' };
    }

    // Filtre par énergie
    if (query.energie) {
        filters['caracteristiques.energie'] = query.energie;
    }

    // Filtre par recherche textuelle
    if (query.recherche) {
        filters.$text = { $search: query.recherche };
    }

    // Filtre par note minimum
    if (query.noteMin) {
        filters.noteMoyenne = { $gte: parseFloat(query.noteMin) };
    }

    // Filtre par livraison
    if (query.livraison === 'true') {
        filters['optionsLivraison.livraison'] = true;
    }

    return filters;
};

// Construire le tri
const buildSort = (sortBy) => {
    const sort = {};
    switch (sortBy) {
        case 'prix_asc':
            sort.prixJour = 1;
            break;
        case 'prix_desc':
            sort.prixJour = -1;
            break;
        case 'note':
            sort.noteMoyenne = -1;
            break;
        case 'recent':
            sort.createdAt = -1;
            break;
        case 'popularite':
            sort.nombreVues = -1;
            break;
        case 'distance':
            // Le tri par distance est géré par la requête géospatiale
            break;
        default:
            sort.createdAt = -1;
    }
    return sort;
};

module.exports = {
    calculateDistance,
    buildGeoQuery,
    buildEnginFilters,
    buildSort
};
