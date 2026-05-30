import axios from 'axios';

const client = axios.create({
  baseURL: 'http://localhost:8000/api',
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

client.interceptors.response.use(
  (response) => response,
  (error) => {
    // Не перезагружаем страницу, если мы уже на экране входа
    if (error.response?.status === 401) {
      // Проверяем, не является ли запрос попыткой авторизации
      const isLoginRequest = error.config.url === '/login';
      
      if (!isLoginRequest && window.location.pathname !== '/login' && window.location.pathname !== '/auth/login') {
        localStorage.removeItem('access_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default client;