// features/rooms/Rooms.jsx
import { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getRooms } from '../../api/rooms';
import * as sdk from 'matrix-js-sdk';
import SBarHeader from './components/SBarHeader/SBarHeader';
import SearchModal from '../../shared/ui/SearchModal/SearchModal';
import RoomList from './components/RoomList/RoomList';
import './Rooms.css';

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
    if (server && mediaId) {
      return appendParams(`/api/download/${server}/${mediaId}`);
    }
  }
  return url;
};

const loadDeletedRoomIds = () => {
  try {
    const saved = localStorage.getItem('deleted_room_ids');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  } catch {
    return new Set();
  }
};

const saveDeletedRoomIds = (ids) => {
  localStorage.setItem('deleted_room_ids', JSON.stringify([...ids]));
};

export default function Rooms({ width }) {
  const [rooms, setRooms] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const matrixClientRef = useRef(null);
  const currentUserIdRef = useRef(null);
  const isMountedRef = useRef(true);
  const deletedRoomIds = useRef(loadDeletedRoomIds());

  const updateDeletedIds = (newSet) => {
    deletedRoomIds.current = newSet;
    saveDeletedRoomIds(newSet);
  };

  useEffect(() => {
    const matrixUserId = localStorage.getItem('matrix_user_id');
    if (matrixUserId) currentUserIdRef.current = matrixUserId;
    return () => { isMountedRef.current = false; };
  }, []);

  const fetchRooms = async () => {
    try {
      if (isMountedRef.current) setIsLoading(true);
      const response = await getRooms();
      if (!isMountedRef.current) return;

      const rawRooms = response.data?.rooms;
      const allRooms = Array.isArray(rawRooms) ? rawRooms : [];

      const filteredRooms = allRooms.filter(room => !deletedRoomIds.current.has(room.id));

      const serverRoomIds = new Set(allRooms.map(r => r.id));
      let changed = false;
      deletedRoomIds.current.forEach(id => {
        if (!serverRoomIds.has(id)) {
          deletedRoomIds.current.delete(id);
          changed = true;
        }
      });
      if (changed) {
        updateDeletedIds(new Set(deletedRoomIds.current));
      }

      const preparedRooms = filteredRooms
        .filter(room => room.id)
        .map(room => {
          const base = {
            id: room.id,
            avatar: normalizeAvatarUrl(room.avatar_url || room.avatar, room.id),
            title: room.title || room.name || 'Без имени',
            subtitle: room.subtitle || 'Нет сообщений',
            unread: Number(room.unread) || 0,
            is_creator: room.is_creator,
            is_direct: room.is_direct,
          };
          if (room.date && room.date.trim() !== '') {
            base.date = room.date;
          }
          return base;
        });

      if (isMountedRef.current) {
        setRooms(prevRooms => {
          const serverMap = new Map(preparedRooms.map(r => [r.id, r]));
          const keptRooms = prevRooms.filter(
            r => !serverMap.has(r.id) && !deletedRoomIds.current.has(r.id)
          );
          return [...preparedRooms, ...keptRooms];
        });
        setError(null);
      }
    } catch (err) {
      console.error('Ошибка загрузки комнат:', err);
      if (isMountedRef.current) {
        setError(err.response?.data?.error || 'Не удалось загрузить список чатов');
      }
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  };

  const updateRoomLastMessage = (roomId, newMessage, timestamp, senderId) => {
    if (!isMountedRef.current) return;
    setRooms(prevRooms =>
      prevRooms.map(room => {
        if (room.id === roomId) {
          let newUnread = room.unread || 0;
          if (senderId && senderId !== currentUserIdRef.current) {
            const isCurrentChat = location.pathname === `/chat/${encodeURIComponent(roomId)}`;
            if (!isCurrentChat) newUnread += 1;
          }
          const updated = { ...room, subtitle: newMessage, unread: newUnread };
          if (timestamp) {
            updated.date = new Date(timestamp).toLocaleString();
          }
          return updated;
        }
        return room;
      })
    );
  };

  const addNewRoom = (roomId) => {
    if (rooms.some(r => r.id === roomId)) return;
    fetchRooms();
  };

  useEffect(() => {
    const matrixToken = localStorage.getItem('matrix_access_token');
    const matrixUserId = localStorage.getItem('matrix_user_id');
    if (!matrixToken || !matrixUserId) return;

    const client = sdk.createClient({
      baseUrl: MATRIX_HOME,
      accessToken: matrixToken,
      userId: matrixUserId,
      pendingEventOrdering: 'detached',
    });
    matrixClientRef.current = client;
    client.startClient({ initialSyncLimit: 0 });

    client.on('Room.timeline', (event, room, toStartOfTimeline) => {
      if (toStartOfTimeline) return;
      if (event.getType() !== 'm.room.message') return;

      const roomId = room.roomId;
      const content = event.getContent();
      const body = content.body || '';
      const msgtype = content.msgtype;
      const sender = event.getSender();

      let displayMessage = '';
      if (msgtype === 'm.text') displayMessage = body;
      else if (msgtype === 'm.emote') displayMessage = `* ${body}`;
      else if (msgtype === 'm.image') displayMessage = '📷 Изображение';
      else if (msgtype === 'm.audio') displayMessage = '🎤 Голосовое сообщение';
      else if (msgtype === 'm.file') displayMessage = '📎 Файл';
      else displayMessage = body || 'Сообщение';

      const timestamp = event.getDate();
      updateRoomLastMessage(roomId, displayMessage, timestamp, sender);
      // Уведомления отключены – ничего не делаем
    });

    client.on('Room.myMembership', (room, membership) => {
      if (membership === 'invite') {
        client.joinRoom(room.roomId)
          .then(() => addNewRoom(room.roomId))
          .catch(err => console.error('Failed to join room', err));
      } else if (membership === 'join') {
        addNewRoom(room.roomId);
      }
    });

    return () => {
      if (matrixClientRef.current) {
        matrixClientRef.current.stopClient();
        matrixClientRef.current.removeAllListeners();
      }
    };
  }, [location.pathname]);

  useEffect(() => {
    fetchRooms();
    const handleRoomsUpdate = () => fetchRooms();
    window.addEventListener('rooms-updated', handleRoomsUpdate);
    return () => window.removeEventListener('rooms-updated', handleRoomsUpdate);
  }, []);

  useEffect(() => {
    const handleClearUnread = (event) => {
      const { roomId } = event.detail;
      setRooms(prev => prev.map(r => r.id === roomId ? { ...r, unread: 0 } : r));
    };
    window.addEventListener('clear-unread', handleClearUnread);
    return () => window.removeEventListener('clear-unread', handleClearUnread);
  }, []);

  useEffect(() => {
    const handleRoomCreated = (event) => {
      const newRoom = event.detail;
      setRooms(prevRooms => {
        if (prevRooms.some(r => r.id === newRoom.id)) return prevRooms;
        const normalized = {
          ...newRoom,
          avatar: newRoom.avatar ? normalizeAvatarUrl(newRoom.avatar, newRoom.id) : '/default-avatar.png',
        };
        if (!normalized.date || (typeof normalized.date === 'string' && normalized.date.trim() === '')) {
          delete normalized.date;
        }
        return [normalized, ...prevRooms];
      });
    };
    window.addEventListener('room-created', handleRoomCreated);
    return () => window.removeEventListener('room-created', handleRoomCreated);
  }, []);

  useEffect(() => {
    const handleRoomUpdated = (event) => {
      const { roomId, title, avatar, subtitle, date, unread } = event.detail;
      setRooms(prevRooms =>
        prevRooms.map(room => {
          if (room.id !== roomId) return room;
          const updated = { ...room };
          if (title !== undefined) updated.title = title;
          if (avatar !== undefined) updated.avatar = normalizeAvatarUrl(avatar, roomId);
          if (subtitle !== undefined) updated.subtitle = subtitle;
          if (unread !== undefined) updated.unread = unread;
          if (date !== undefined && date !== null && date !== '') {
            updated.date = date;
          } else {
            delete updated.date;
          }
          return updated;
        })
      );
    };
    window.addEventListener('room-updated', handleRoomUpdated);
    return () => window.removeEventListener('room-updated', handleRoomUpdated);
  }, []);

  useEffect(() => {
    const handleRoomDeleted = (event) => {
      const { roomId } = event.detail;
      const newSet = new Set(deletedRoomIds.current);
      newSet.add(roomId);
      updateDeletedIds(newSet);
      setRooms(prevRooms => prevRooms.filter(room => room.id !== roomId));
    };
    window.addEventListener('room-deleted', handleRoomDeleted);
    return () => window.removeEventListener('room-deleted', handleRoomDeleted);
  }, []);

  const filteredRooms = rooms.filter(room =>
    room.title?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleRoomClick = (room) => {
    setRooms(prev => prev.map(r => r.id === room.id ? { ...r, unread: 0 } : r));
    navigate(`/chat/${encodeURIComponent(room.id)}`, {
      state: { isCreator: room.is_creator, isDirect: room.is_direct },
    });
  };

  if (isLoading) return <div className="rooms-loading" style={{ width }}>Загрузка диалогов...</div>;
  if (error) return <div className="rooms-error" style={{ width }}>{error}</div>;

  return (
    <div className="rooms-container" style={{ width, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <SBarHeader
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        placeholder="Поиск по имени собеседника"
        onSearchClick={() => setSearchModalOpen(true)}
      />
      {filteredRooms.length === 0 ? (
        <div className="rooms-empty">{searchTerm ? 'Ничего не найдено' : 'Нет чатов'}</div>
      ) : (
        <RoomList rooms={filteredRooms} onRoomClick={handleRoomClick} />
      )}
      {searchModalOpen && <SearchModal onClose={() => setSearchModalOpen(false)} />}
    </div>
  );
}