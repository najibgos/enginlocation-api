const distance = require('./geolocation');

// Envoyer une notification en temps réel via Socket.io
const emitNotification = (io, userId, type, title, message, data = {}) => {
    try {
        const ioInstance = require('../server').getIO();
        if (ioInstance) {
            ioInstance.to(`user_${userId}`).emit('notification', {
                type,
                titre: title,
                message,
                donnees: data,
                date: new Date()
            });
        }
    } catch (error) {
        console.error('Erreur emission notification:', error.message);
    }
};

// Sauvegarder une notification en base
const saveNotification = async (NotificationModel, destinataireId, type, titre, message, expediteurId = null, donnees = null) => {
    try {
        const notif = await NotificationModel.create({
            destinataire: destinataireId,
            expediteur: expediteurId,
            type,
            titre,
            message,
            donnees
        });
        return notif;
    } catch (error) {
        console.error('Erreur sauvegarde notification:', error.message);
        return null;
    }
};

// Notifier toutes les parties d'une réservation
const notifyReservation = async (models, reservation, type, titreTemplate, messageTemplate) => {
    const notifications = [];

    // Notifier le locataire
    const notifLocataire = await saveNotification(
        models.Notification,
        reservation.locataire,
        type,
        titreTemplate.replace('{role}', 'Votre'),
        messageTemplate,
        reservation.proprietaire,
        { reservationId: reservation._id, enginId: reservation.engin }
    );
    notifications.push(notifLocataire);

    // Notifier le propriétaire
    const notifProprietaire = await saveNotification(
        models.Notification,
        reservation.proprietaire,
        type,
        titreTemplate.replace('{role}', 'Nouvelle'),
        messageTemplate,
        reservation.locataire,
        { reservationId: reservation._id, enginId: reservation.engin }
    );
    notifications.push(notifProprietaire);

    return notifications;
};

module.exports = {
    emitNotification,
    saveNotification,
    notifyReservation
};
