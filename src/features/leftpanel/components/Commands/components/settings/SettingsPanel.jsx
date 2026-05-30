import { useState, useEffect, useRef } from 'react';
import Button from '../../../../../../shared/ui/Button/Button';
import ListPanel from '../../../../../../shared/ui/ListPanel/ListPanel';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import * as sdk from 'matrix-js-sdk';
import './SettingsPanel.css';

const MATRIX_HOME = import.meta.env.VITE_MATRIX_HOMESERVER_URL || 'http://localhost:8008';

const mxcToAvatarProxy = (mxcUrl) => {
  if (!mxcUrl || !mxcUrl.startsWith('mxc://')) return mxcUrl;
  const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
  if (!match) return mxcUrl;
  return `/api/user/avatar/${match[1]}/${match[2]}`;
};

export default function SettingsPanel({ onClose }) {
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [matrixClient, setMatrixClient] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const blobUrlRef = useRef(null);

  const loadAvatarWithAuth = async (mxcUrl) => {
    const proxyUrl = mxcToAvatarProxy(mxcUrl);
    const jwtToken = localStorage.getItem('access_token');
    if (!jwtToken) return null;
    try {
      const response = await fetch(proxyUrl, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (response.ok) {
        const blob = await response.blob();
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const blobUrl = URL.createObjectURL(blob);
        blobUrlRef.current = blobUrl;
        return blobUrl;
      }
      return null;
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('matrix_access_token');
    const userId = localStorage.getItem('matrix_user_id');
    const jwtToken = localStorage.getItem('access_token');
    if (!token || !userId) {
      setError('Нет данных для подключения к Matrix');
      return;
    }
    const client = sdk.createClient({
      baseUrl: MATRIX_HOME,
      accessToken: token,
      userId: userId,
    });
    setMatrixClient(client);

    client.getProfileInfo(userId).then(async (profile) => {
      setDisplayName(profile.displayname || '');
      if (profile.avatar_url) {
        const finalUrl = await loadAvatarWithAuth(profile.avatar_url);
        setAvatarPreview(finalUrl || '');
      }
    }).catch(err => console.error(err));

    fetch('/api/user', {
      headers: { Authorization: `Bearer ${jwtToken}` }
    })
      .then(res => res.json())
      .then(user => setPhone(user.phone || ''))
      .catch(err => console.error('Failed to load phone', err));

    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Пожалуйста, выберите изображение');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Размер файла не должен превышать 2 МБ');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setError('');
  };

  const uploadAvatar = async () => {
    if (!avatarFile) return;
    setUploadingAvatar(true);
    setError('');
    setSuccess('');
    const formData = new FormData();
    formData.append('avatar', avatarFile);
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/user/avatar', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Ошибка загрузки аватара');
      }
      const data = await response.json();
      setSuccess('Аватар успешно обновлён');
      if (data.avatar_url) {
        const finalUrl = await loadAvatarWithAuth(data.avatar_url);
        setAvatarPreview(finalUrl || '');
      }
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setUploadingAvatar(false);
      setAvatarFile(null);
    }
  };

  const handleUpdateDisplayName = async () => {
    if (!matrixClient) return;
    if (!displayName.trim()) {
      setError('Отображаемое имя не может быть пустым');
      return;
    }
    setIsLoading(true);
    setError('');
    setSuccess('');
    try {
      await matrixClient.setDisplayName(displayName.trim());
      setSuccess('Отображаемое имя обновлено');
      window.dispatchEvent(new CustomEvent('profile-updated', {
        detail: { userId: localStorage.getItem('matrix_user_id'), displayName: displayName.trim() }
      }));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Ошибка обновления имени');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePhone = async () => {
    setIsLoading(true);
    setError('');
    setSuccess('');
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/user/phone', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone }),
      });
      if (!response.ok) throw new Error('Ошибка обновления телефона');
      setSuccess('Телефон обновлён');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!matrixClient) return;
    if (!oldPassword || !newPassword || newPassword !== confirmPassword) {
      setError('Проверьте правильность ввода паролей');
      return;
    }
    if (newPassword.length < 8) {
      setError('Новый пароль должен содержать минимум 8 символов');
      return;
    }
    setIsLoading(true);
    setError('');
    setSuccess('');
    try {
      const token = localStorage.getItem('matrix_access_token');
      const userId = localStorage.getItem('matrix_user_id');
      const response = await fetch(`${MATRIX_HOME}/_matrix/client/v3/account/password`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          auth: { type: 'm.login.password', user: userId, password: oldPassword },
          new_password: newPassword,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Ошибка смены пароля');
      }
      setSuccess('Пароль успешно изменён');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="settings-panel-container">
        <ListPanel
          center={
            <div className="settings-form-content">
              <h2>Настройки профиля</h2>

              <div className="settings-section">
                <h3>Аватар</h3>
                <div className="avatar-preview">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar preview" className="avatar-img" />
                  ) : (
                    <div className="avatar-placeholder">Нет аватара</div>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleAvatarChange}
                  disabled={uploadingAvatar}
                />
                <Button
                  text={uploadingAvatar ? 'Загрузка...' : 'Загрузить аватар'}
                  onClick={uploadAvatar}
                  disabled={!avatarFile || uploadingAvatar}
                />
              </div>

              <div className="settings-section">
                <h3>Отображаемое имя</h3>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ваше имя"
                  disabled={isLoading}
                />
                <Button text="Обновить имя" onClick={handleUpdateDisplayName} disabled={isLoading} />
              </div>

              <div className="settings-section">
                <h3>Контактный телефон</h3>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+7 123 456-78-90"
                  disabled={isLoading}
                />
                <Button text="Обновить телефон" onClick={handleUpdatePhone} disabled={isLoading} />
              </div>

              <div className="settings-section">
                <h3>Смена пароля</h3>
                <input
                  type="password"
                  placeholder="Текущий пароль"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  disabled={isLoading}
                />
                <input
                  type="password"
                  placeholder="Новый пароль (мин. 8 символов)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isLoading}
                />
                <input
                  type="password"
                  placeholder="Подтвердите пароль"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                />
                <Button text="Сменить пароль" onClick={handleChangePassword} disabled={isLoading} />
              </div>

              {error && <div className="error-message">{error}</div>}
              {success && <div className="success-message">{success}</div>}
            </div>
          }
          bottom={
            <div className="settings-panel-bottom">
              <Button text="Закрыть" onClick={onClose} />
            </div>
          }
        />
      </div>
    </>
  );
}