import { useState } from 'react';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import './MemberModal.css';

const ROLE_LABELS = {
  developer_frontend: 'Фронтенд разработчик',
  developer_backend: 'Бэкенд разработчик',
  project_manager: 'Проджект менеджер',
  admin: 'Администратор',
  customer: 'Заказчик',
};

const normalizeAvatarUrl = (url, roomId) => {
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

export default function MembersModal({
  roomId,
  members = [],
  allContacts = [],
  loading,
  canKick,
  onKickUser,
  onClose,
}) {
  const [kickingUserId, setKickingUserId] = useState(null);

  const contactsMap = new Map((allContacts || []).map(c => [c.matrix_user_id, c]));

  const handleKick = async (userId) => {
    if (!window.confirm(`Исключить пользователя ${userId}?`)) return;
    setKickingUserId(userId);
    try {
      await onKickUser(userId); // теперь onKickUser асинхронный и сам обновляет список
    } catch {
      // ошибка уже обработана в ChatInfo (alert)
    } finally {
      setKickingUserId(null);
    }
  };

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="members-modal">
        <div className="members-modal-header">
          <h3>Участники ({members.length})</h3>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>
        {loading ? (
          <div className="loading-members">Загрузка...</div>
        ) : (
          <ul className="members-list">
            {members.map((member) => {
              const contact = contactsMap.get(member.userId);
              const role = contact ? contact.role : '';
              const position = contact ? contact.position : '';
              return (
                <li key={member.userId} className="member-item">
                  <img
                    src={member.avatarUrl ? normalizeAvatarUrl(member.avatarUrl, roomId) : '/default-avatar.png'}
                    alt={member.displayName}
                    className="member-avatar"
                  />
                  <div className="member-info">
                    <span className="member-name">{member.displayName}</span>
                    <span className="member-role">
                      {role ? ROLE_LABELS[role] || role : ''}
                      {position ? ` · ${position}` : ''}
                    </span>
                  </div>
                  {canKick && (
                    <button
                      className="member-kick-btn"
                      onClick={() => handleKick(member.userId)}
                      disabled={kickingUserId === member.userId}
                      title="Исключить"
                    >
                      {kickingUserId === member.userId ? '...' : '\u00D7'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}