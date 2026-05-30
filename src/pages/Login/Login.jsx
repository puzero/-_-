import './Login.css';
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { loginRequest } from '../../api/auth';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isBlockedRedirect = new URLSearchParams(location.search).get('blocked') === '1';

  const handleSubmit = (e) => {
    // Гарантированно отменяем стандартную отправку формы и всплытие
    e.preventDefault();
    e.stopPropagation();

    // Сбрасываем ошибку
    setError('');

    // Простейшая валидация на пустоту
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    if (!password) {
      setError('Password is required');
      return;
    }

    if (isLoading) return; // защита от повторной отправки

    setIsLoading(true);

    loginRequest(email, password)
      .then((response) => {
        const { token, matrix_token, matrix_user_id, user } = response.data;
        if (!token) throw new Error('Token not received from server');

        // Сохраняем данные в localStorage
        localStorage.setItem('access_token', token);
        if (matrix_token) localStorage.setItem('matrix_access_token', matrix_token);
        if (matrix_user_id) localStorage.setItem('matrix_user_id', matrix_user_id);
        if (user) {
          localStorage.setItem('user', JSON.stringify(user));
          localStorage.setItem('user_is_admin', user.is_admin ? 'true' : 'false');
          localStorage.setItem('user_id', user.id);
          localStorage.setItem('user_name', user.name);
        }

        // Перенаправление на главную (можно заменить на сообщение об успехе)
        navigate('/', { replace: true });
        // Если нужно остаться на странице и показать сообщение:
        // setError(''); setSuccess('Вход выполнен успешно!');
      })
      .catch((err) => {
        console.error('Login error:', err);
        const status = err.response?.status;
        const message =
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Login failed. Check credentials.';
        if (status === 403 && message.toLowerCase().includes('blocked')) {
          setError('Your account has been blocked. Please contact the administrator..');
        } else {
          setError(message);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  return (
    <div className="login-form">
      <h2>Welcome back</h2>
      <p className="subhead">Sign in to your account</p>

      {isBlockedRedirect && (
        <div className="error-message">
          ❌ Ваша учетная запись была заблокирована. Обратитесь к администратору.
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">E‑Mail</label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="hello@example.com"
            autoComplete="email"
            disabled={isLoading}
          />
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            autoComplete="current-password"
            disabled={isLoading}
          />
        </div>

        {error && <div className="error-message">{error}</div>}

        <button type="submit" className="login-btn" disabled={isLoading}>
          {isLoading ? 'Logging in...' : 'Log in →'}
        </button>
      </form>
    </div>
  );
}