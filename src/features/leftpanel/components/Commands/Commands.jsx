import { useState, useEffect, useRef, useCallback } from 'react';
import Button from '../../../../shared/ui/Button/Button';
import ListItem from '../../../../shared/ui/ListItem/ListItem';
import { getCurrentUser } from '../../../../api/user';
import * as sdk from 'matrix-js-sdk';
import './Commands.css';
import Chats from './components/chats/Chats';
import Contacts from './components/contacts/Contacts';
import SettingsPanel from './components/settings/SettingsPanel';
import UsersPanel from './components/users/UsersPanel';
import AdminMessages from './components/adminMessages/adminMessages';
import CreateRoomModal from './components/chats/components/CreateRoomModal/CreateRoomModal';

const MATRIX_HOME = import.meta.env.VITE_MATRIX_HOMESERVER_URL || 'http://localhost:8008';

const mxcToAvatarProxy = (mxcUrl) => {
  if (!mxcUrl || !mxcUrl.startsWith('mxc://')) return mxcUrl;
  const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
  if (!match) return mxcUrl;
  return `/api/user/avatar/${match[1]}/${match[2]}`;
};

export default function Commands({ active, onClick }) {
  const [chatsActive, setChatsActive] = useState(false);
  const [contactsActive, setContactsActive] = useState(false);
  const [settingsActive, setSettingsActive] = useState(false);
  const [usersActive, setUsersActive] = useState(false);
  const [adminMessagesActive, setAdminMessagesActive] = useState(false);
  const [createRoomModalOpen, setCreateRoomModalOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [userRole, setUserRole] = useState('developer');
  const skipResetRef = useRef(false);
  const blobUrlRef = useRef(null);

  const loadAvatarWithAuth = useCallback(async (proxyUrl) => {
    const jwtToken = localStorage.getItem('access_token');
    if (!jwtToken) return null;
    try {
      const response = await fetch(proxyUrl, { headers: { Authorization: `Bearer ${jwtToken}` } });
      if (response.ok) {
        const blob = await response.blob();
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const blobUrl = URL.createObjectURL(blob);
        blobUrlRef.current = blobUrl;
        return blobUrl;
      }
      return null;
    } catch (err) {
      console.error(err);
      return null;
    }
  }, []);

  const fetchUserAndProfile = useCallback(async () => {
    try {
      const userResponse = await getCurrentUser();
      const user = userResponse.data;
      setIsAdmin(user.is_admin || false);
      setUserRole(user.role || 'developer');

      const matrixToken = localStorage.getItem('matrix_access_token');
      const matrixUserId = localStorage.getItem('matrix_user_id');
      if (matrixToken && matrixUserId) {
        const client = sdk.createClient({
          baseUrl: MATRIX_HOME,
          accessToken: matrixToken,
          userId: matrixUserId,
          logLevel: 'warn',
        });
        const profile = await client.getProfileInfo(matrixUserId);
        const avatarMxc = profile.avatar_url;
        if (avatarMxc) {
          const proxyUrl = mxcToAvatarProxy(avatarMxc);
          const finalUrl = await loadAvatarWithAuth(proxyUrl);
          if (finalUrl) setAvatarPreview(finalUrl);
        }
      } else if (user.avatar_url) {
        const proxyUrl = mxcToAvatarProxy(user.avatar_url);
        const finalUrl = await loadAvatarWithAuth(proxyUrl);
        if (finalUrl) setAvatarPreview(finalUrl);
      }
    } catch (err) {
      console.error('Failed to fetch user info or profile', err);
    }
  }, [loadAvatarWithAuth]);

  useEffect(() => {
    fetchUserAndProfile();
  }, [fetchUserAndProfile]);

  useEffect(() => {
    if (active) fetchUserAndProfile();
  }, [active, fetchUserAndProfile]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!active && !skipResetRef.current) {
      setChatsActive(false);
      setContactsActive(false);
      setSettingsActive(false);
      setUsersActive(false);
      setAdminMessagesActive(false);
      setCreateRoomModalOpen(false);
    }
    skipResetRef.current = false;
  }, [active]);

  const closeMainMenu = () => {
    if (active) {
      skipResetRef.current = true;
      onClick();
    }
  };

  const handleChats = () => {
    closeMainMenu();
    setChatsActive(!chatsActive);
  };
  const handleContacts = () => {
    closeMainMenu();
    setContactsActive(!contactsActive);
  };
  const handleSettings = () => {
    closeMainMenu();
    setSettingsActive(!settingsActive);
  };
  const handleUsers = () => {
    closeMainMenu();
    setUsersActive(!usersActive);
  };
  const handleAdminMessages = () => {
    closeMainMenu();
    setAdminMessagesActive(!adminMessagesActive);
  };

  // Открытие модалки создания комнаты – закрываем чаты
  const handleCreateRoom = () => {
    setChatsActive(false);
    setCreateRoomModalOpen(true);
  };

  const handleRoomCreated = () => {
    setCreateRoomModalOpen(false);
    setChatsActive(true);
  };

  const handleCreateRoomCancel = () => {
    setCreateRoomModalOpen(false);
    setChatsActive(true);
  };

  const handleToggleMainMenu = (e) => {
    e.stopPropagation();
    onClick();
  };

  return (
    <>
      <div>
        <Button src="/icons/settings.svg" onClick={handleToggleMainMenu} width="100%" />
        <div className={active ? 'hamburger-list open' : 'hamburger-list'}>
          <img src={avatarPreview || '/default-avatar.png'} alt="avatar" className="avatar-img" />
          <div>
            <ListItem title="чаты" textAlign="center" onClick={handleChats} />
            <ListItem title="контакты" textAlign="center" onClick={handleContacts} />
            {isAdmin && <ListItem title="пользователи" textAlign="center" onClick={handleUsers} />}
            {isAdmin && <ListItem title="архив сообщений" textAlign="center" onClick={handleAdminMessages} />}
            <ListItem title="настройки" textAlign="center" onClick={handleSettings} />
          </div>
        </div>
      </div>

      {chatsActive && <Chats onClose={handleChats} onCreateRoom={handleCreateRoom} />}
      {contactsActive && <Contacts onClose={handleContacts} />}
      {settingsActive && <SettingsPanel onClose={handleSettings} />}
      {usersActive && <UsersPanel onClose={handleUsers} />}
      {adminMessagesActive && <AdminMessages onClose={handleAdminMessages} />}
      {createRoomModalOpen && (
        <CreateRoomModal
          onClose={handleCreateRoomCancel}
          onSuccess={handleRoomCreated}
          userRole={userRole}
        />
      )}
    </>
  );
}