// features/leftpanel/components/Commands/components/adminMessages/AdminMessages.jsx
import { useState, useEffect, useCallback, useRef } from 'react';
import client from '../../../../../../api/client';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import './adminMessages.css';

const formatSender = (rawSender) => {
  if (!rawSender) return '';
  return rawSender.replace(/^@/, '').replace(/:.*$/, '');
};

export default function AdminMessages({ onClose }) {
  const [messages, setMessages] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ref для предотвращения гонки запросов
  const abortControllerRef = useRef(null);

  // Загрузка списка комнат (один раз)
  const fetchRooms = useCallback(async () => {
    try {
      const response = await client.get('/admin/archive/rooms');
      const allRooms = response.data || [];
      const uniqueRooms = [];
      const seenIds = new Set();
      allRooms.forEach((room) => {
        if (!seenIds.has(room.id)) {
          uniqueRooms.push(room);
          seenIds.add(room.id);
        }
      });
      setRooms(uniqueRooms);
    } catch (err) {
      console.error('Ошибка загрузки комнат', err);
    }
  }, []);

  // Загрузка сообщений с фильтрацией дубликатов
  const fetchMessages = useCallback(async (searchTerm, roomId) => {
    // Отменяем предыдущий запрос
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params = {};
      if (searchTerm) params.search = searchTerm;
      if (roomId) params.room_id = roomId;
      const response = await client.get('/admin/archive/messages', {
        params,
        signal: controller.signal,
      });
      const rawMessages = response.data.data || response.data;

      // ✅ Удаляем дубликаты по ID сообщения
      const uniqueMap = new Map();
      rawMessages.forEach((msg) => {
        // Если сообщение уже есть, оставляем последнее (или первое, без разницы)
        if (!uniqueMap.has(msg.id)) {
          uniqueMap.set(msg.id, msg);
        }
      });
      const uniqueMessages = Array.from(uniqueMap.values());

      setMessages(uniqueMessages);
    } catch (err) {
      if (err.name === 'AbortError') return; // игнорируем отменённые запросы
      console.error('Ошибка загрузки архива', err);
      setError('Не удалось загрузить сообщения');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // Первоначальная загрузка комнат
  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  // Загрузка сообщений при изменении search или selectedRoom
  useEffect(() => {
    fetchMessages(search, selectedRoom);
    // cleanup: отмена запроса при размонтировании
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [search, selectedRoom, fetchMessages]);

  const handleDownload = async (msg) => {
    try {
      const token = localStorage.getItem('access_token');
      const response = await client.get(`/admin/archive/messages/${msg.event_id}/download`, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
      });

      const blob = new Blob([response.data]);

      let extension = '';
      if (msg.msgtype === 'm.audio') {
        extension = '.webm';
      } else if (msg.msgtype === 'm.image') {
        extension = '.jpg';
      } else if (msg.msgtype === 'm.video') {
        extension = '.mp4';
      } else if (msg.msgtype === 'm.file') {
        extension = '';
      }

      let fileName = msg.body || 'file';
      if (extension && !fileName.toLowerCase().endsWith(extension)) {
        fileName += extension;
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Ошибка скачивания', err);
      alert('Не удалось скачать файл');
    }
  };

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="admin-messages-modal">
        <div className="admin-messages-header">
          <h2>Архив сообщений</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="filters">
          <input
            type="text"
            placeholder="Поиск по тексту..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)}>
            <option value="">Все комнаты</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} {room.is_deleted ? '(удалена)' : ''}
              </option>
            ))}
          </select>
        </div>

        {error && <div className="error-message">{error}</div>}

        <div className="messages-list">
          {loading ? (
            <div className="loading">Загрузка...</div>
          ) : messages.length === 0 ? (
            <div className="empty">Сообщений не найдено</div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="message-item">
                <div className="message-meta">
                  <span className="sender">{formatSender(msg.sender)}</span>
                  <span className="room">{msg.room_name || msg.room_id}</span>
                  <span className="date">
                    {msg.origin_server_ts && msg.origin_server_ts > 0
                      ? new Date(msg.origin_server_ts).toLocaleString()
                      : ''}
                  </span>
                </div>
                {msg.msgtype === 'm.text' || msg.msgtype === 'm.emote' ? (
                  <div className="message-body">{msg.body}</div>
                ) : msg.msgtype === 'm.image' || msg.msgtype === 'm.file' || msg.msgtype === 'm.video' ? (
                  <div className="message-body file-link" onClick={() => handleDownload(msg)}>
                    📎 {msg.body || 'Файл'}
                  </div>
                ) : msg.msgtype === 'm.audio' ? (
                  <div className="message-body file-link" onClick={() => handleDownload(msg)}>
                    🎤 {msg.body || 'Голосовое сообщение'}
                  </div>
                ) : (
                  <div className="message-body">{msg.body}</div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}