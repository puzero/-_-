// features/chat/components/chatinfo/components/MemberModal/MemberModal.jsx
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
  // Используем matrix_access_token, а не access_token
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
  members,
  contactsInfo,
  loading,
  canKick,
  onKickUser,
  onClose,
}) {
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
              const role = contactsInfo[member.userId] || '';
              return (
                <li key={member.userId} className="member-item">
                  <img
                    src={member.avatarUrl ? normalizeAvatarUrl(member.avatarUrl, roomId) : '/default-avatar.png'}
                    alt={member.displayName}
                    className="member-avatar"
                  />
                  <div className="member-info">
                    <span className="member-name">{member.displayName}</span>
                    {role && <span className="member-role">{ROLE_LABELS[role] || role}</span>}
                  </div>
                  {canKick && (
                    <button
                      className="member-kick-btn"
                      onClick={() => onKickUser(member.userId)}
                      title="Исключить"
                    >
                      &times;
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