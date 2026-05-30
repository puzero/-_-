// shared/ui/InviteUserModal/InviteUserModal.jsx
import { useState, useEffect } from 'react';
import Overlay from '../Overlay/Overlay';
import { inviteToRoom } from '../../../api/rooms';
import './InviteUserModal.css';

const ROLE_LABELS = {
  admin: 'Администратор',
  developer: 'Разработчик',
  project_manager: 'Проджект менеджер',
  customer: 'Заказчик',
};

const normalizeAvatarUrl = (url, roomId) => {
  // функция нормализации аватара (можно скопировать из Chat.jsx или импортировать)
  if (!url || typeof url !== 'string') return '/default-avatar.png';
  const token = localStorage.getItem('access_token');
  const appendParams = (base) => {
    const params = [];
    if (token) params.push(`token=${encodeURIComponent(token)}`);
    if (roomId) params.push(`room_id=${encodeURIComponent(roomId)}`);
    if (params.length === 0) return base;
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}${params.join('&')}`;
  };
  if (url.startsWith('/api/download/')) {
    if (url.includes('token=') || url.includes('room_id=')) return url;
    return appendParams(url);
  }
  if (url.startsWith('mxc://')) {
    const match = url.match(/^mxc:\/\/([^/]+)\/(.+)$/);
    if (match) {
      const [, server, mediaId] = match;
      return appendParams(`/api/download/${server}/${mediaId}`);
    }
    return '/default-avatar.png';
  }
  if (url.startsWith('/api/user/avatar/')) {
    const parts = url.split('/');
    const server = parts[4];
    const mediaId = parts[5];
    if (server && mediaId) return appendParams(`/api/download/${server}/${mediaId}`);
  }
  return url;
};

export default function InviteUserModal({ roomId, onClose, members, allContacts }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [inviting, setInviting] = useState(null);

  // Множество Matrix ID текущих участников
  const memberIds = new Set(members.map(m => m.userId));

  // Фильтруем контакты: исключаем уже присутствующих в комнате
  const availableContacts = allContacts.filter(contact => {
    if (memberIds.has(contact.matrix_user_id)) return false;
    // Можно также исключить текущего пользователя? Обычно он уже участник, поэтому memberIds его содержит.
    const searchLower = searchTerm.toLowerCase();
    const name = (contact.display_name || contact.name || '').toLowerCase();
    const matrixId = String(contact.matrix_user_id || '').toLowerCase();
    const position = (contact.position || '').toLowerCase();
    return name.includes(searchLower) || matrixId.includes(searchLower) || position.includes(searchLower);
  });

  const handleInvite = async (contact) => {
    if (inviting) return;
    setInviting(contact.id);
    try {
      await inviteToRoom(roomId, contact.matrix_user_id);
      // Можно показать уведомление об успехе или закрыть модалку
      alert(`Приглашение отправлено пользователю ${contact.display_name || contact.name}`);
      // Обновить список участников снаружи? Можно вызвать колбэк или перезагрузить.
      // Здесь просто закрываем модалку, ChatInfo загрузит обновлённых участников при следующем открытии.
      onClose();
    } catch (err) {
      console.error('Ошибка приглашения', err);
      alert('Не удалось пригласить пользователя');
    } finally {
      setInviting(null);
    }
  };

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="invite-modal">
        <div className="invite-modal-header">
          <h3>Пригласить участников</h3>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="invite-search">
          <input
            type="text"
            placeholder="Поиск по имени, должности..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <ul className="invite-list">
          {availableContacts.length === 0 ? (
            <li className="invite-empty">Нет доступных пользователей</li>
          ) : (
            availableContacts.map(contact => (
              <li key={contact.id} className="invite-item">
                <img
                  src={contact.avatar_url ? normalizeAvatarUrl(contact.avatar_url, roomId) : '/default-avatar.png'}
                  alt={contact.display_name || contact.name}
                  className="invite-avatar"
                />
                <div className="invite-info">
                  <span className="invite-name">{contact.display_name || contact.name}</span>
                  <span className="invite-role">
                    {ROLE_LABELS[contact.role] || contact.role}
                    {contact.position ? ` · ${contact.position}` : ''}
                  </span>
                </div>
                <button
                  className="invite-btn"
                  onClick={() => handleInvite(contact)}
                  disabled={inviting === contact.id}
                >
                  {inviting === contact.id ? '...' : 'Пригласить'}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </>
  );
}