import client from './client';

/**
 * Получить список всех зарегистрированных пользователей (глобальные контакты)
 * GET /api/contacts
 */
export const getContacts = () => {
  return client.get('/contacts');
};

export const addContact = (data) => {
  return client.post('/contacts', data);
};


export const deleteContact = (userId) => {
  return client.delete(`/contacts/${userId}`);
};

export const getOrCreateDmRoom = (userId) => {
    return client.post('/rooms/dm', { user_id: userId });
};