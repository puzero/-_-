// src/api/admin.js
import client from './client';

/**
 * Получить список всех пользователей (только администратор).
 * GET /api/admin/users
 */
export const getUsers = () => {
    return client.get('/admin/users');
};

/**
 * Создать нового пользователя (администратор).
 * POST /api/admin/users
 * @param {string} name
 * @param {string} email
 * @param {string} phone 
 * @param {string} password 
 * @param {string} [role='developer'] 
 */
export const createUser = (name, email, phone, password, role = 'developer', position = '') => {
    return client.post('/admin/users', { name, email, phone, password, role, position });
};
/**
 * Удалить пользователя (локально + деактивировать в Matrix).
 * DELETE /api/admin/users/{id}
 * @param {number|string} userId - ID пользователя в локальной БД
 */
export const deleteUser = (userId) => {
    return client.delete(`/admin/users/${userId}`);
};

/**
 * Заблокировать пользователя в Matrix.
 * PUT /api/admin/users/{id}/block
 * @param {number|string} userId - ID пользователя
 */
export const blockUser = (userId) => {
    return client.put(`/admin/users/${userId}/block`);
};

/**
 * Разблокировать пользователя в Matrix.
 * PUT /api/admin/users/{id}/unblock
 * @param {number|string} userId - ID пользователя
 */
export const unblockUser = (userId) => {
    return client.put(`/admin/users/${userId}/unblock`);
};

/**
 * Сбросить пароль пользователя (администратор).
 * POST /api/admin/users/{id}/reset-password
 * @param {number|string} userId - ID пользователя
 * @param {string} newPassword - новый пароль
 */
export const resetUserPassword = (userId, newPassword) => {
    return client.post(`/admin/users/${userId}/reset-password`, { new_password: newPassword });
};