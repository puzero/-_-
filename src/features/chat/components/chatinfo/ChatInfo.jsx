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
  members,
  memberCount,
  onMemberCountChange,
  onRefreshMembers,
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

  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [allContacts, setAllContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  const loadContacts = async () => {
    if (!isGroup || !roomId) return;
    setLoadingContacts(true);
    try {
      const contactsRes = await fetch('/api/contacts', {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` }
      });
      if (contactsRes.ok) {
        const contacts = await contactsRes.json();
        setAllContacts(contacts);
      }
    } catch (e) {
      console.warn('Failed to load contacts', e);
    } finally {
      setLoadingContacts(false);
    }
  };

  useEffect(() => {
    loadContacts();
  }, [isGroup, roomId]);

  // ✅ Асинхронное удаление: сначала запрос, потом обновление списка
  const handleKickUser = async (userId) => {
    if (!window.confirm(`Исключить пользователя ${userId}?`)) return;
    try {
      await kickFromRoom(roomId, userId);
      // При успехе запрашиваем актуальный список участников с сервера
      if (onRefreshMembers) await onRefreshMembers();
    } catch (err) {
      console.error('Ошибка исключения:', err);
      alert('Не удалось исключить пользователя');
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

        {isGroup && (
          <div className="chat-info-members-btn" style={{ padding: '0 20px', marginTop: '16px' }}>
            <button
              className="btn btn-edit"
              onClick={() => setMembersModalOpen(true)}
              disabled={loadingContacts}
            >
              <img src="/icons/mode-portrait.svg" alt="" className="btn-icon" />
              Участники ({memberCount})
            </button>
          </div>
        )}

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

        {isAdmin && (
          <div className="chat-info-delete">
            <button className="btn btn-danger" onClick={handleDeleteRoom}>Удалить чат</button>
          </div>
        )}

        <div className="chat-info-contact">
          {!isGroup && (
            <>
              <ListItem title={companionName || 'Вы'} text="Собеседник" marginLeftItem="30px" />
              <ListItem title={companionStatus || 'Не в сети'} text="Статус" marginLeftItem="30px" />
            </>
          )}
        </div>

        <div className="chat-info-files">
          <MessageStats stats={stats} onStatClick={handleStatClick} />
        </div>
      </div>
      <Overlay onClick={onChatInfoClick} />

      {membersModalOpen && (
        <MembersModal
          roomId={roomId}
          members={members}
          allContacts={allContacts}
          loading={loadingContacts}
          canKick={isAdmin || isCreator}
          onKickUser={handleKickUser}
          onClose={() => setMembersModalOpen(false)}
        />
      )}

      {inviteModalOpen && (
        <InviteUserModal
          roomId={roomId}
          onClose={() => setInviteModalOpen(false)}
          members={members}
          allContacts={allContacts}
          onInvited={onRefreshMembers}
        />
      )}
    </>
  );
}