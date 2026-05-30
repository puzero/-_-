import client from './client';

/**
 * Получить список комнат (DM и групповых) для текущего пользователя
 * GET /api/matrix/rooms
 */
export const getRooms = () => {
    return client.get('/matrix/rooms');
};

/**
 * Создать новую групповую комнату
 * POST /api/matrix/rooms
 * @param {Object} data - { name, room_type, alias?, invite?, public? }
 */
export const createRoom = (data) => {
    return client.post('/matrix/rooms', data);
};

/**
 * Получить детальную информацию о комнате
 * GET /api/matrix/rooms/{roomId}
 */
export const getRoom = (roomId) => {
    return client.get(`/matrix/rooms/${roomId}`);
};

/**
 * Покинуть комнату
 * POST /api/matrix/rooms/{roomId}/leave
 */
export const leaveRoom = (roomId) => {
    return client.post(`/matrix/rooms/${roomId}/leave`);
};

/**
 * Удалить комнату (только админ)
 * DELETE /api/matrix/rooms/{roomId}
 * @param {string} roomId - ID комнаты
 * @param {boolean} force - если true, комната удаляется глобально через админ-API
 */
export const deleteRoom = (roomId, force = false) => {
    return client.delete(`/matrix/rooms/${roomId}`, {
        data: { force }
    });
};

/**
 * Пригласить пользователя в комнату
 * POST /api/matrix/rooms/{roomId}/invite
 * @param {string} roomId - ID комнаты
 * @param {string} userId - Matrix ID пользователя
 */
export const inviteToRoom = (roomId, userId) => {
    return client.post(`/matrix/rooms/${roomId}/invite`, { user_id: userId });
};

/**
 * Исключить пользователя из комнаты
 * POST /api/matrix/rooms/{roomId}/kick
 * @param {string} roomId - ID комнаты
 * @param {string} userId - Matrix ID пользователя
 * @param {string} reason - причина
 */
export const kickFromRoom = (roomId, userId, reason = '') => {
    return client.post(`/matrix/rooms/${roomId}/kick`, { user_id: userId, reason });
};

/**
 * Обновить название комнаты
 * PUT /api/matrix/rooms/{roomId}/name
 * @param {string} roomId - ID комнаты
 * @param {string} name - новое название
 */
export const updateRoomName = (roomId, name) => {
    return client.put(`/matrix/rooms/${roomId}/name`, { name });
};

/**
 * Обновить аватар комнаты
 * PUT /api/matrix/rooms/{roomId}/avatar
 * @param {string} roomId - ID комнаты
 * @param {string} avatarUrl - mxc:// URL аватара
 */
export const updateRoomAvatar = (roomId, avatarUrl) => {
    return client.put(`/matrix/rooms/${roomId}/avatar`, { avatar_url: avatarUrl });
};

/**
 * Поиск сообщений
 * POST /api/matrix/search
 * @param {string} query - поисковый запрос
 */
export const searchMessages = (query) => {
    return client.post('/matrix/search', { query });
};