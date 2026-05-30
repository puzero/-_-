import client from './client';

export const loginRequest = (email, password) => {
  return client.post('/login', { email, password });
};

export const logoutRequest = () => {
  return client.post('/logout');
};

export const registerRequest = (name, email, phone, password, passwordConfirmation) => {
  return client.post('/register', { name, email, phone, password, password_confirmation: passwordConfirmation });
};