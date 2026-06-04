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
            is_creator: room.is_creator,
            is_direct: room.is_direct,
          };
          if (room.date && room.date.trim() !== '') {
            base.date = room.date;
          }
          return base;
        });

      if (isMountedRef.current) {
        setRooms(preparedRooms);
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

  const updateRoomLastMessage = (roomId, newMessage, timestamp) => {
    if (!isMountedRef.current) return;
    setRooms(prevRooms =>
      prevRooms.map(room => {
        if (room.id === roomId) {
          const updated = { ...room, subtitle: newMessage };
          if (timestamp) {
            updated.date = new Date(timestamp).toLocaleString();
          }
          return updated;
        }
        return room;
      })
    );
  };

  const refreshLastMessage = async (roomId) => {
    try {
      const token = localStorage.getItem('matrix_access_token');
      if (!token) return;
      const res = await fetch(
        `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages?dir=b&limit=5`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const events = data.chunk || [];
      const lastValidEvent = events.find(ev => {
        if (ev.type !== 'm.room.message') return false;
        if (ev.unsigned?.redacted_because) return false;
        const content = ev.content || {};
        if (!content.body && !content.msgtype) return false;
        return true;
      });

      if (lastValidEvent) {
        const body = lastValidEvent.content.body || '';
        const msgtype = lastValidEvent.content.msgtype;
        let displayMessage = '';
        if (msgtype === 'm.text') displayMessage = body;
        else if (msgtype === 'm.emote') displayMessage = `* ${body}`;
        else if (msgtype === 'm.image') displayMessage = '📷 Изображение';
        else if (msgtype === 'm.audio') displayMessage = '🎤 Голосовое сообщение';
        else if (msgtype === 'm.file') displayMessage = '📎 Файл';
        else displayMessage = body || 'Сообщение';
        const date = lastValidEvent.origin_server_ts
          ? new Date(lastValidEvent.origin_server_ts).toLocaleString()
          : '';
        setRooms(prev =>
          prev.map(r =>
            r.id === roomId ? { ...r, subtitle: displayMessage, date } : r
          )
        );
      } else {
        setRooms(prev =>
          prev.map(r =>
            r.id === roomId ? { ...r, subtitle: 'Нет сообщений', date: '' } : r
          )
        );
      }
    } catch (err) {
      // тихо игнорируем
    }
  };

  const addNewRoom = (roomId) => {
    if (rooms.some(r => r.id === roomId)) return;
    fetchRooms();
  };

  // При возврате на главную страницу обновляем список, чтобы избежать мигания удалённых сообщений
  useEffect(() => {
    if (location.pathname === '/') {
      fetchRooms();
    }
  }, [location.pathname]);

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

      let displayMessage = '';
      if (msgtype === 'm.text') displayMessage = body;
      else if (msgtype === 'm.emote') displayMessage = `* ${body}`;
      else if (msgtype === 'm.image') displayMessage = '📷 Изображение';
      else if (msgtype === 'm.audio') displayMessage = '🎤 Голосовое сообщение';
      else if (msgtype === 'm.file') displayMessage = '📎 Файл';
      else displayMessage = body || 'Сообщение';

      const timestamp = event.getDate();
      updateRoomLastMessage(roomId, displayMessage, timestamp);
    });

    client.on('Room.redaction', (redactionEvent, room) => {
      if (!room) return;
      const roomId = room.roomId;
      refreshLastMessage(roomId);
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
      const { roomId, title, avatar, subtitle, date } = event.detail;
      setRooms(prevRooms =>
        prevRooms.map(room => {
          if (room.id !== roomId) return room;
          const updated = { ...room };
          if (title !== undefined) updated.title = title;
          if (avatar !== undefined) updated.avatar = normalizeAvatarUrl(avatar, roomId);
          if (subtitle !== undefined) updated.subtitle = subtitle;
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