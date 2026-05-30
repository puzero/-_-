// features/leftpanel/components/Commands/components/register/RegisterPanel.jsx
import { useState } from 'react';
import Button from '../../../../../../shared/ui/Button/Button';
import ListPanel from '../../../../../../shared/ui/ListPanel/ListPanel';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import { createUser } from '../../../../../../api/admin';
import './RegisterPanel.css';

export default function RegisterPanel({ onClose }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState('');           // должность
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [role, setRole] = useState('developer');           // единая роль разработчика
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [success, setSuccess] = useState(false);

  // Только латиница, цифры, дефис, подчёркивание, минимум 3 символа
  const nameRegex = /^[a-z0-9_\-]*$/;

  const validateName = (value) => {
    if (!value.trim()) { setNameError('Введите имя пользователя'); return false; }
    if (value.length < 3) { setNameError('Имя должно содержать минимум 3 символа'); return false; }
    if (value !== value.toLowerCase()) { setNameError('Имя не может содержать заглавные буквы'); return false; }
    if (!nameRegex.test(value)) { setNameError('Имя может содержать только строчные латинские буквы, цифры, дефис и подчёркивание'); return false; }
    setNameError('');
    return true;
  };

  const handleNameChange = (e) => {
    const newValue = e.target.value;
    setName(newValue);
    validateName(newValue);
  };

  const validate = () => {
    if (!validateName(name)) return false;
    if (!email.trim()) { setError('Введите email'); return false; }
    const emailRegex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
    if (!emailRegex.test(email)) { setError('Введите корректный email'); return false; }
    if (phone && !/^[\d\s\+\(\)\-]+$/.test(phone)) { setError('Номер телефона может содержать только цифры, пробелы, +, -, (, )'); return false; }
    if (!password) { setError('Введите пароль'); return false; }
    if (password.length < 8) { setError('Пароль должен содержать минимум 8 символов'); return false; }
    if (password !== passwordConfirmation) { setError('Пароли не совпадают'); return false; }
    setError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setIsLoading(true);
    setError('');
    try {
      // createUser принимает параметры: name, email, phone, password, role, position
      await createUser(name.trim(), email.trim(), phone.trim(), password, role, position.trim());
      setSuccess(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      console.error('Registration failed', err);
      const message = err.response?.data?.message || err.response?.data?.error || 'Ошибка регистрации';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => onClose();

  if (success) {
    return (
      <>
        <Overlay onClick={onClose} />
        <div className="register-panel-container">
          <ListPanel center={<div className="register-success-message">✅ Пользователь успешно создан!</div>} />
        </div>
      </>
    );
  }

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="register-panel-container">
        <ListPanel
          center={
            <form onSubmit={handleSubmit} className="register-form">
              <div className="form-group">
                <label>Имя пользователя *</label>
                <input type="text" placeholder="ivan" value={name} onChange={handleNameChange} disabled={isLoading} autoFocus />
                {nameError && <div className="field-error">{nameError}</div>}
                <small>Только строчные латинские буквы, цифры, дефис, подчёркивание. Мин. 3 символа.</small>
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" placeholder="user@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} />
              </div>
              <div className="form-group">
                <label>Телефон (необязательно)</label>
                <input type="tel" placeholder="+7 123 456-78-90" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={isLoading} />
              </div>
              <div className="form-group">
                <label>Должность</label>
                <input type="text" placeholder="Например: Ведущий разработчик" value={position} onChange={(e) => setPosition(e.target.value)} disabled={isLoading} />
              </div>
              <div className="form-group">
                <label>Роль *</label>
                <select value={role} onChange={(e) => setRole(e.target.value)} disabled={isLoading}>
                  <option value="developer">Разработчик</option>
                  <option value="project_manager">Проджект менеджер</option>
                  <option value="admin">Администратор</option>
                  <option value="customer">Заказчик</option>
                </select>
              </div>
              <div className="form-group">
                <label>Пароль *</label>
                <input type="password" placeholder="Минимум 8 символов" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} />
              </div>
              <div className="form-group">
                <label>Подтверждение пароля *</label>
                <input type="password" placeholder="Повторите пароль" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} disabled={isLoading} />
              </div>
              {error && <div className="error-message">{error}</div>}
              <div className="form-actions">
                <Button text="Отмена" onClick={handleCancel} type="button" disabled={isLoading} />
                <Button text="Зарегистрировать" type="submit" disabled={isLoading || !!nameError} />
              </div>
            </form>
          }
        />
      </div>
    </>
  );
}