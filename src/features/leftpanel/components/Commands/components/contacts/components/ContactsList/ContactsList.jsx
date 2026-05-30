// src/features/leftpanel/components/Commands/components/contacts/components/ContactsList/ContactsList.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getContacts } from '../../../../../../../../api/contacts';
import { getOrCreateDmRoom } from '../../../../../../../../api/contacts';
import './ContactsList.css';

export default function ContactsList() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [creating, setCreating] = useState(null);
  const [currentMatrixUserId, setCurrentMatrixUserId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const matrixUserId = localStorage.getItem('matrix_user_id');
    setCurrentMatrixUserId(matrixUserId);
  }, []);

  const fetchContacts = async () => {
    try {
      setLoading(true);
      const response = await getContacts();
      setContacts(response.data);
    } catch (err) {
      console.error('Failed to load contacts', err);
      setError('Не удалось загрузить список пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const filteredContacts = contacts.filter(contact => {
    // Исключаем самого себя из списка
    if (currentMatrixUserId && contact.matrix_user_id === currentMatrixUserId) {
      return false;
    }
    const searchLower = searchTerm.toLowerCase();
    const name = (contact.display_name || contact.name || '').toLowerCase();
    const matrixId = String(contact.matrix_user_id || '').toLowerCase();
    const position = (contact.position || '').toLowerCase();
    return name.includes(searchLower) || matrixId.includes(searchLower) || position.includes(searchLower);
  });

  const handleStartChat = async (contact) => {
    if (creating) return;
    const matrixUserId = contact.matrix_user_id;
    if (!matrixUserId) {
      alert('У пользователя нет Matrix ID');
      return;
    }
    setCreating(contact.id);
    try {
      const response = await getOrCreateDmRoom(matrixUserId);
      const roomId = response.data.room_id;
      if (roomId) {
        // Оповещаем об оптимистично созданной комнате
        window.dispatchEvent(new CustomEvent('room-created', {
          detail: {
            id: roomId,
            title: contact.display_name || contact.name || 'Собеседник',
            avatar: '/default-avatar.png',
            subtitle: 'Нет сообщений',
            date: '',
            unread: 0,
            is_direct: true,
            is_creator: true,
          }
        }));
        window.dispatchEvent(new CustomEvent('rooms-updated'));
        navigate(`/chat/${encodeURIComponent(roomId)}`);
      } else {
        throw new Error('room_id not received');
      }
    } catch (err) {
      console.error('Failed to create/open DM room', err);
      const message = err.response?.data?.error || 'Не удалось начать чат';
      alert(message);
    } finally {
      setCreating(null);
    }
  };

  if (loading) return <div className="contacts-loading">Загрузка...</div>;
  if (error) return <div className="contacts-error">{error}</div>;

  return (
    <div className="contacts-list-wrapper">
      <div className="contacts-search">
        <input
          type="text"
          placeholder="Поиск по имени, ID или должности..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
      </div>
      {filteredContacts.length === 0 ? (
        <div className="contacts-empty">
          {searchTerm ? 'Ничего не найдено' : 'Нет пользователей'}
        </div>
      ) : (
        <ul className="contacts-list">
          {filteredContacts.map(contact => (
            <li key={contact.id} className="contact-item">
              <div className="contact-info">
                <span className="contact-name">{contact.display_name || contact.name}</span>
                {contact.position && <span className="contact-position">{contact.position}</span>}
              </div>
              <button
                className="start-chat-btn"
                onClick={() => handleStartChat(contact)}
                disabled={creating === contact.id}
              >
                {creating === contact.id ? 'Создание...' : 'Написать'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}