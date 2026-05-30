import { useState } from 'react';
import { createRoom } from '../../../../../../../../api/rooms';
import Button from '../../../../../../../../shared/ui/Button/Button';
import Overlay from '../../../../../../../../shared/ui/Overlay/Overlay';
import './CreateRoomModal.css';

export default function CreateRoomModal({ onClose, onSuccess, userRole }) {
  const [roomName, setRoomName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!roomName.trim()) {
      setError('Название комнаты обязательно');
      return;
    }
    setIsLoading(true);
    setError('');
    const requestData = { name: roomName.trim(), room_type: userRole };
    try {
      const response = await createRoom(requestData);
      const newRoom = response.data.room;

      const formattedRoom = {
        id: response.data.room_id,
        title: newRoom?.name || roomName.trim(),
        avatar: '/default-avatar.png',
        subtitle: 'Нет сообщений',
        date: '',
        unread: 0,
        is_direct: false,
        is_creator: true,
      };
      window.dispatchEvent(new CustomEvent('room-created', { detail: formattedRoom }));

      onSuccess();
    } catch (err) {
      console.error('Failed to create room:', err);
      setError(err.response?.data?.message || err.response?.data?.error || 'Ошибка создания комнаты');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="create-room-modal">
        <div className="modal-header">
          <h3>Создать новую комнату</h3>
          <button className="close-btn" onClick={onClose} aria-label="Закрыть">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <input
              type="text"
              placeholder="Название комнаты"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              autoFocus
            />
            {error && <div className="error-message">{error}</div>}
          </div>
          <div className="modal-actions">
            <Button text="Отмена" onClick={onClose} type="button" />
            <Button text={isLoading ? 'Создание...' : 'Создать'} type="submit" disabled={isLoading} />
          </div>
        </form>
      </div>
    </>
  );
}