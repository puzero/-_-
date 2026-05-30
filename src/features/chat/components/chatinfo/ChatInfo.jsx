// features/chat/components/chatinfo/ChatInfo.jsx
import './ChatInfo.css';
import { useEffect, useMemo, useState, useRef } from 'react';
import Cross from '../../../../shared/ui/Cross/Cross';
import Person from '../../../../shared/ui/Person/Person';
import Overlay from '../../../../shared/ui/Overlay/Overlay';
import ListItem from '../../../../shared/ui/ListItem/ListItem';
import MessageStats from './components/MessageStats/MessageStats';
import InviteUserModal from '../../../../shared/ui/InviteUserModal/InviteUserModal';
import MembersModal from './components/MemberModal/MemberModal';
import { updateRoomName, updateRoomAvatar, deleteRoom, kickFromRoom } from '../../../../api/rooms';

const MATRIX_HOME = import.meta.env.VITE_MATRIX_HOMESERVER_URL || 'http://localhost:8008';

// Нормализация URL аватара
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

export default function ChatInfo({
  onChatInfoClick,
  roomId,
  roomName: initialRoomName,
  roomAvatar: initialRoomAvatar,
  companionName,
  companionAvatar,
  companionStatus,
  onCallClick,
  messages = [],
  onOpenFileModal,
  isGroup = false,
  isCreator = false,
  isAdmin = false,
  matrixClient,
  onRoomDeleted,
  onRoomNameUpdate,
  onRoomAvatarUpdate,
}) {
  const [roomName, setRoomName] = useState(initialRoomName);
  const [roomAvatar, setRoomAvatar] = useState(initialRoomAvatar);
  const [editNameMode, setEditNameMode] = useState(false);
  const [newRoomName, setNewRoomName] = useState(initialRoomName);
  const [updatingName, setUpdatingName] = useState(false);
  const [updatingAvatar, setUpdatingAvatar] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const avatarInputRef = useRef(null);

  const [members, setMembers] = useState([]);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [allContacts, setAllContacts] = useState([]); // все контакты с ролями и должностями

  // Загрузка участников комнаты и полного списка контактов
  const loadMembersAndContacts = async () => {
    if (!isGroup || !roomId) return;
    setLoadingMembers(true);
    try {
      // 1. Участники комнаты через Matrix API
      const token = localStorage.getItem('matrix_access_token');
      if (!token) throw new Error('No matrix token');
      const res = await fetch(
        `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.clear();
          window.location.href = '/login';
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const active = (data.chunk || []).filter(m => m.membership !== 'leave' && m.membership !== 'ban');
      const membersList = active.map(m => ({
        userId: m.state_key,
        displayName: m.content?.displayname || m.state_key.split(':')[0].substring(1),
        avatarUrl: m.content?.avatar_url || null,
      }));
      setMembers(membersList);

      // 2. Все контакты (с ролями и должностями) через Sanctum API
      const contactsRes = await fetch('/api/contacts', {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` }
      });
      if (contactsRes.ok) {
        const contacts = await contactsRes.json(); // массив объектов с полями: id, matrix_user_id, display_name, role, position, avatar_url...
        setAllContacts(contacts);
      }
    } catch (e) {
      console.warn('Failed to load members/contacts', e);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    loadMembersAndContacts();
  }, [isGroup, roomId]);

  const handleKickUser = async (userId) => {
    if (!window.confirm(`Исключить пользователя ${userId}?`)) return;
    try {
      await kickFromRoom(roomId, userId);
      await loadMembersAndContacts(); // обновить список
    } catch (err) {
      console.error(err);
      alert('Ошибка исключения пользователя');
    }
  };

  const canManage = isGroup && (isCreator || isAdmin);
  const displayName = isGroup ? roomName : (companionName || 'Собеседник');
  const displayAvatar = isGroup ? (roomAvatar || '/default-group.png') : (companionAvatar || '/default-avatar.png');
  const displayStatus = isGroup ? '' : (companionStatus || 'Не в сети');

  const stats = useMemo(() => ({
    text: messages.filter(m => m.type === 'text').length,
    audio: messages.filter(m => m.type === 'audio').length,
    photo: messages.filter(m => m.type === 'photo').length,
    file: messages.filter(m => m.type === 'file').length,
  }), [messages]);

  const formatDate = (msg) => msg.date || '';
  const messageToItem = (msg) => {
    const date = formatDate(msg);
    const base = { date };
    switch (msg.type) {
      case 'text': return { ...base, text: msg.text || '', name: msg.text || '', type: 'text' };
      case 'photo': return { ...base, name: msg.text || 'Изображение', thumbnail: msg.data?.uri || '', size: msg.data?.size || '', url: msg.data?.uri, type: 'photo' };
      case 'audio': const audioUrl = msg.audioSrc || msg.data?.url || msg.data?.src; return { ...base, name: msg.text || 'Аудиозапись', size: msg.data?.size || '', url: audioUrl, type: 'audio' };
      case 'file': return { ...base, name: msg.text || 'Файл', size: msg.data?.size || '', url: msg.data?.url || msg.fileURL, type: 'file' };
      default: return { ...base, name: 'Сообщение', text: msg.text || '', type: 'text' };
    }
  };

  const handleStatClick = (category) => {
    const titles = { text: 'Текстовые сообщения', audio: 'Голосовые сообщения', photo: 'Изображения', file: 'Файлы' };
    let filtered = [];
    if (category === 'text') filtered = messages.filter(m => m.type === 'text');
    else if (category === 'audio') filtered = messages.filter(m => m.type === 'audio');
    else if (category === 'photo') filtered = messages.filter(m => m.type === 'photo');
    else if (category === 'file') filtered = messages.filter(m => m.type === 'file');
    const items = filtered.map(messageToItem);
    if (onOpenFileModal) onOpenFileModal(titles[category], items, category === 'photo' ? 'photo' : (category === 'audio' ? 'audio' : 'file'));
  };

  const handleUpdateRoomName = async () => {
    if (!newRoomName.trim()) return;
    setUpdatingName(true);
    setError('');
    setSuccess('');
    try {
      await updateRoomName(roomId, newRoomName.trim());
      setRoomName(newRoomName.trim());
      setEditNameMode(false);
      setSuccess('Название чата обновлено');
      setTimeout(() => setSuccess(''), 3000);
      if (onRoomNameUpdate) onRoomNameUpdate(newRoomName.trim());
      window.dispatchEvent(new CustomEvent('room-updated', { detail: { roomId, title: newRoomName.trim() } }));
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Ошибка обновления названия');
    } finally {
      setUpdatingName(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUpdatingAvatar(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('access_token');
      const uploadRes = await fetch('/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData });
      if (!uploadRes.ok) throw new Error('Upload failed');
      const { content_uri } = await uploadRes.json();
      await updateRoomAvatar(roomId, content_uri);
      const avatarUrl = normalizeAvatarUrl(content_uri, roomId);
      setRoomAvatar(avatarUrl);
      if (onRoomAvatarUpdate) onRoomAvatarUpdate(content_uri);
      setSuccess('Аватар обновлён');
      setTimeout(() => setSuccess(''), 3000);
      window.dispatchEvent(new CustomEvent('room-updated', { detail: { roomId, avatar: avatarUrl } }));
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Ошибка обновления аватара');
    } finally {
      setUpdatingAvatar(false);
      e.target.value = '';
    }
  };

  const handleDeleteRoom = async () => {
    if (!window.confirm('Вы уверены, что хотите удалить эту комнату? Это действие необратимо.')) return;
    try {
      await deleteRoom(roomId, true);
      window.dispatchEvent(new CustomEvent('room-deleted', { detail: { roomId } }));
      window.dispatchEvent(new CustomEvent('rooms-updated'));
      if (onRoomDeleted) onRoomDeleted();
      onChatInfoClick();
    } catch (err) {
      console.error(err);
      alert('Ошибка удаления комнаты');
    }
  };

  return (
    <>
      <div className="chat-info">
        <Cross onClick={onChatInfoClick} />
        <Person name={displayName} avatar={displayAvatar} status={displayStatus} height="100px" width="100px" marginTop="20px" />

        {/* Кнопки быстрых действий (пока скрыты) */}
        {/* <div className="chat-info-buttons"> ... </div> */}

        {/* Редактирование для администратора/создателя */}
        {canManage && (
          <div className="chat-info-edit">
            {editNameMode ? (
              <div className="edit-room-name">
                <input type="text" value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} placeholder="Новое название" />
                <div className="edit-actions">
                  <button className="btn btn-primary" onClick={handleUpdateRoomName} disabled={updatingName}>Сохранить</button>
                  <button className="btn btn-secondary" onClick={() => setEditNameMode(false)}>Отмена</button>
                </div>
                {error && <div className="error-message">{error}</div>}
                {success && <div className="success-message">{success}</div>}
              </div>
            ) : (
              <button className="btn btn-edit" onClick={() => setEditNameMode(true)}>
                <img src="/icons/redact.svg" alt="" className="btn-icon" />
                Редактировать название
              </button>
            )}

            <button className="btn btn-edit" onClick={() => avatarInputRef.current.click()} disabled={updatingAvatar}>
              <img src="/icons/eye.svg" alt="" className="btn-icon" />
              {updatingAvatar ? 'Загрузка...' : 'Изменить аватар'}
            </button>
            <input type="file" ref={avatarInputRef} style={{ display: 'none' }} accept="image/*" onChange={handleAvatarChange} />

            <button className="btn btn-edit" onClick={() => setInviteModalOpen(true)}>
              <img src="/icons/add.svg" alt="" className="btn-icon" />
              Добавить участника
            </button>
          </div>
        )}

        {/* Только администратор может удалить чат */}
        {isAdmin && (
          <div className="chat-info-delete">
            <button className="btn btn-danger" onClick={handleDeleteRoom}>Удалить чат</button>
          </div>
        )}

        {/* Информация о собеседнике для личного чата */}
        <div className="chat-info-contact">
          {!isGroup && (
            <>
              <ListItem title={companionName || 'Вы'} text="Собеседник" marginLeftItem="30px" />
              <ListItem title={companionStatus || 'Не в сети'} text="Статус" marginLeftItem="30px" />
            </>
          )}
        </div>

        {/* Статистика сообщений */}
        <div className="chat-info-files">
          <MessageStats stats={stats} onStatClick={handleStatClick} />
        </div>
      </div>
      <Overlay onClick={onChatInfoClick} />

      {/* Модальное окно участников */}
      {membersModalOpen && (
        <MembersModal
          roomId={roomId}
          members={members}
          allContacts={allContacts}        // передаём полные контакты
          loading={loadingMembers}
          canKick={isAdmin || isCreator}
          onKickUser={handleKickUser}
          onClose={() => setMembersModalOpen(false)}
        />
      )}

      {/* Модальное окно приглашения */}
      {inviteModalOpen && (
        <InviteUserModal
          roomId={roomId}
          onClose={() => setInviteModalOpen(false)}
          members={members}                // текущие участники
          allContacts={allContacts}        // все контакты для фильтрации
        />
      )}
    </>
  );
}