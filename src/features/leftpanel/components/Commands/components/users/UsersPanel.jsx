// features/leftpanel/components/Commands/components/users/UsersPanel.jsx
import { useState, useEffect } from 'react';
import Button from '../../../../../../shared/ui/Button/Button';
import ListPanel from '../../../../../../shared/ui/ListPanel/ListPanel';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import { getUsers, deleteUser, blockUser, unblockUser } from '../../../../../../api/admin';
import RegisterPanel from '../register/RegisterPanel';
import './UsersPanel.css';

export default function UsersPanel({ onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await getUsers();
      setUsers(response.data.users);
    } catch (err) {
      console.error('Failed to fetch users', err);
      setError('Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setCurrentUserId(user.id);
      } catch(e) {}
    }
    fetchUsers();
  }, []);

  const handleDeleteUser = async (userId) => {
    if (userId === currentUserId) {
      alert('Вы не можете удалить самого себя');
      return;
    }
    if (!confirm('Вы уверены, что хотите удалить этого пользователя?')) return;
    setActionInProgress({ userId, action: 'delete' });
    try {
      await deleteUser(userId);
      await fetchUsers();
    } catch (err) {
      console.error('Failed to delete user', err);
      alert('Ошибка при удалении пользователя');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleBlockToggle = async (user) => {
    if (user.id === currentUserId) {
      alert('Вы не можете заблокировать самого себя');
      return;
    }

    const isCurrentlyBlocked = user.is_blocked;
    const newBlockedState = !isCurrentlyBlocked;
    const action = newBlockedState ? 'block' : 'unblock';

    if (!confirm(`Вы уверены, что хотите ${newBlockedState ? 'заблокировать' : 'разблокировать'} пользователя ${user.name}?`)) return;

    setActionInProgress({ userId: user.id, action });

    // Оптимистичное обновление
    setUsers(prevUsers =>
      prevUsers.map(u =>
        u.id === user.id ? { ...u, is_blocked: newBlockedState } : u
      )
    );

    try {
      if (newBlockedState) {
        await blockUser(user.id);
      } else {
        await unblockUser(user.id);
      }
      await fetchUsers(); // синхронизация с сервером
    } catch (err) {
      // Откат при ошибке
      setUsers(prevUsers =>
        prevUsers.map(u =>
          u.id === user.id ? { ...u, is_blocked: isCurrentlyBlocked } : u
        )
      );
      console.error(`Failed to ${action} user`, err);
      alert(`Ошибка при ${newBlockedState ? 'блокировке' : 'разблокировке'} пользователя`);
    } finally {
      setActionInProgress(null);
    }
  };

  const filteredUsers = users.filter(user => {
    const searchLower = searchTerm.toLowerCase();
    const name = (user.name || '').toLowerCase();
    const matrixId = String(user.matrix_user_id || '').toLowerCase();
    const position = (user.position || '').toLowerCase();
    return name.includes(searchLower) || matrixId.includes(searchLower) || position.includes(searchLower);
  });

  const handleAddUser = () => setShowRegister(true);
  const handleRegisterClose = () => {
    setShowRegister(false);
    fetchUsers();
  };

  if (showRegister) {
    return <RegisterPanel onClose={handleRegisterClose} />;
  }

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="users-panel-container">
        <ListPanel
          center={
            <div className="users-content">
              <div className="users-search">
                <input
                  type="text"
                  placeholder="Поиск по имени, ID или должности..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="users-search-input"
                />
              </div>
              {loading && <div className="users-loading">Загрузка...</div>}
              {error && <div className="users-error">{error}</div>}
              {!loading && !error && (
                <ul className="users-list">
                  {filteredUsers.length === 0 ? (
                    <li className="users-empty">Нет пользователей</li>
                  ) : (
                    filteredUsers.map(user => (
                      <li key={user.id} className="user-item">
                        <div className="user-info">
                          <span className="user-name">{user.name}</span>
                          {user.position && <span className="user-position">{user.position}</span>}
                        </div>
                        <div className="user-actions">
                          <button
                            className={`block-btn ${user.is_blocked ? 'unblock' : 'block'}`}
                            onClick={() => handleBlockToggle(user)}
                            disabled={actionInProgress?.userId === user.id || user.id === currentUserId}
                          >
                            {actionInProgress?.userId === user.id
                              ? '...'
                              : (user.is_blocked ? 'Разблокировать' : 'Заблокировать')}
                          </button>
                          <button
                            className="delete-user-btn"
                            onClick={() => handleDeleteUser(user.id)}
                            disabled={actionInProgress?.userId === user.id || user.id === currentUserId}
                          >
                            {actionInProgress?.userId === user.id && actionInProgress?.action === 'delete'
                              ? '...'
                              : 'Удалить'}
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          }
          bottom={
            <div className="users-bottom">
              <Button text="Добавить пользователя" onClick={handleAddUser} />
              <Button text="Закрыть" onClick={onClose} />
            </div>
          }
        />
      </div>
    </>
  );
}