import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Input } from 'react-chat-elements';
import * as sdk from 'matrix-js-sdk';
import { saveAs } from 'file-saver';
import Companion from './components/Companion/Companion';
import ChatInfo from './components/chatinfo/ChatInfo';
import Call from './components/Call/Call';
import VoiceRecorder from './components/VioceRecorder/VoiceRecorder';
import FileUploader from './components/FileUploader/FileUploader';
import CustomMessageList from './components/CustomMessageList/CustomMessageList';
import FileListModal from '../../shared/ui/FileListModal/FileListModal';
import InviteUserModal from '../../shared/ui/InviteUserModal/InviteUserModal';
import { getRoom } from '../../api/rooms';
import './Chat.css';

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

export default function Chat() {
  const { 'chat-id': roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isCreator: initialIsCreator, isDirect: initialIsDirect } = location.state || {};

  const isDirectChat = initialIsDirect === true;

  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chatInfoActive, setChatInfoActive] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomAvatar, setRoomAvatar] = useState('/default-avatar.png');
  const [companionName, setCompanionName] = useState('');
  const [companionAvatar, setCompanionAvatar] = useState('/default-avatar.png');
  const [companionStatus, setCompanionStatus] = useState('');
  const [isGroup, setIsGroup] = useState(!isDirectChat);
  const [isCreator, setIsCreator] = useState(initialIsCreator || false);
  const [sendingInProgress, setSendingInProgress] = useState(false);
  const [fileModalProps, setFileModalProps] = useState(null);
  const [memberCount, setMemberCount] = useState(0);
  const [members, setMembers] = useState([]);

  const matrixClient = useRef(null);
  const isSyncingRef = useRef(false);
  const companionUserIdRef = useRef(null);
  const audioElementRef = useRef(new Audio());
  const chatInfoWasOpenRef = useRef(false);
  const senderNames = useRef(new Map());
  const processedEventIds = useRef(new Set());
  const abortControllerRef = useRef(null);
  const roomDisplayNameRef = useRef('');

  const getMatrixToken = () => localStorage.getItem('matrix_access_token');
  const getCurrentUserId = () => localStorage.getItem('matrix_user_id');
  const isAdmin = localStorage.getItem('user_is_admin') === 'true';

  // ✅ fetchMembers больше не зависит от isGroup (только roomId) – теперь он всегда выполняется при вызове
  const fetchMembers = useCallback(async () => {
    if (!roomId) return;
    try {
      const token = getMatrixToken();
      const membersUrl = `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`;
      const res = await fetch(membersUrl, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        const membersMap = new Map();
        (data.chunk || []).forEach(event => {
          if (event.content?.membership !== 'leave') {
            membersMap.set(event.state_key, event); // последнее событие перезапишет предыдущее
          }
        });
        const membersList = Array.from(membersMap.values()).map(m => ({
          userId: m.state_key,
          displayName: m.content?.displayname || m.state_key.split(':')[0].substring(1),
          avatarUrl: m.content?.avatar_url || null,
        }));
        setMembers(membersList);
        setMemberCount(membersList.length);
      }
    } catch (err) {
      console.warn('Failed to fetch members', err);
    }
  }, [roomId]);

  const initClient = () => {
    const token = getMatrixToken();
    const userId = getCurrentUserId();
    if (!token || !userId) return null;
    return sdk.createClient({
      baseUrl: MATRIX_HOME,
      accessToken: token,
      userId: userId,
      logLevel: 'warn',
      pendingEventOrdering: 'detached',
    });
  };

  const archiveMessage = useCallback(async (event) => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return;
      const content = event.getContent ? event.getContent() : event.content;
      const body = content.body || '';
      const msgtype = content.msgtype || 'm.text';
      const sender = event.getSender ? event.getSender() : event.sender;
      const eventId = event.getId ? event.getId() : event.event_id;
      const originTs = event.getDate ? event.getDate().getTime() : (event.origin_server_ts || Date.now());
      const mediaUrl = content.url || null;

      await fetch('/api/archive/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          room_id: roomId,
          room_name: roomDisplayNameRef.current,
          sender: sender,
          body: body,
          msgtype: msgtype,
          event_id: eventId,
          origin_server_ts: originTs,
          media_url: mediaUrl,
        }),
      });
    } catch (err) {
      // тихо игнорируем ошибки архивации
    }
  }, [roomId]);

  useEffect(() => {
    if (isGroup) {
      roomDisplayNameRef.current = roomName || roomId;
    } else {
      const myName = senderNames.current.get(getCurrentUserId()) || getCurrentUserId()?.split(':')[0]?.substring(1) || 'Я';
      roomDisplayNameRef.current = `${companionName || 'Собеседник'} - ${myName}`;
    }
  }, [roomName, companionName, isGroup, roomId]);

  const fetchSenderName = async (sender) => {
    if (senderNames.current.has(sender)) return senderNames.current.get(sender);
    try {
      const token = getMatrixToken();
      const resp = await fetch(`${MATRIX_HOME}/_matrix/client/v3/profile/${encodeURIComponent(sender)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = await resp.json();
        const name = data.displayname || sender.split(':')[0].substring(1);
        senderNames.current.set(sender, name);
        return name;
      }
    } catch (e) {}
    const fallback = sender.split(':')[0].substring(1);
    senderNames.current.set(sender, fallback);
    return fallback;
  };

  const formatMatrixEvent = (event, currentUserId) => {
    const type = event.getType ? event.getType() : event.type;
    if (type !== 'm.room.message') return null;
    const content = event.getContent ? event.getContent() : event.content;
    const sender = event.getSender ? event.getSender() : event.sender;
    const position = sender === currentUserId ? 'right' : 'left';
    const eventId = event.getId ? event.getId() : event.event_id;
    const dateTs = event.getDate ? event.getDate() : new Date(event.origin_server_ts);
    const msgtype = content.msgtype;

    const title = senderNames.current.get(sender) || sender.split(':')[0].substring(1);
    const date = new Date(dateTs).toLocaleString();
    const base = { id: eventId, position, title, date };

    if (msgtype === 'm.text') return { ...base, type: 'text', text: content.body };
    if (msgtype === 'm.emote') return { ...base, type: 'text', text: `* ${content.body}` };
    if (msgtype === 'm.audio') {
      const audioSrc = normalizeAvatarUrl(content.url, roomId);
      return {
        ...base,
        type: 'audio',
        text: content.body || 'Голосовое сообщение',
        audioSrc,
        data: { url: audioSrc, size: content.info?.size, src: audioSrc },
      };
    }
    if (msgtype === 'm.image') {
      const imgSrc = normalizeAvatarUrl(content.url, roomId);
      return { ...base, type: 'photo', text: content.body || 'Изображение', data: { uri: imgSrc, size: content.info?.size } };
    }
    if (msgtype === 'm.file' || msgtype === 'm.video') {
      const fileUrl = normalizeAvatarUrl(content.url, roomId);
      return {
        ...base,
        type: 'file',
        text: content.body || 'Файл',
        data: { url: fileUrl, size: content.info?.size, mimeType: content.info?.mimetype },
        fileURL: fileUrl,
      };
    }
    return null;
  };

  const loadHistoryViaHttp = async (token, roomId, signal) => {
    try {
      const url = `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages?dir=b&limit=50`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const events = data.chunk.reverse();

      const validEvents = events.filter(ev => {
        if (ev.unsigned?.redacted_because) return false;
        const content = ev.content || {};
        if (!content.body && !content.msgtype) return false;
        return true;
      });

      const currentUserId = getCurrentUserId();
      const uniqueSenders = [...new Set(validEvents.map(ev => ev.sender || ev.getSender?.()))];
      await Promise.all(uniqueSenders.map(s => fetchSenderName(s)));

      const formatted = validEvents.map(ev => formatMatrixEvent(ev, currentUserId)).filter(Boolean);
      formatted.forEach(m => processedEventIds.current.add(m.id));
      return formatted;
    } catch (err) {
      if (err.name === 'AbortError') return [];
      console.error('Failed to load history', err);
      return [];
    }
  };

  const uploadContent = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('access_token');
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Upload failed');
    }
    const data = await response.json();
    return data.content_uri;
  };

const sendFile = async (file) => {
  if (!matrixClient.current || isLoading) return;
  let tmpId = null;
  try {
    setSendingInProgress(true);
    const contentUri = await uploadContent(file);
    let msgtype = 'm.file';
    let info = {};
    if (file.type.startsWith('image/')) {
      msgtype = 'm.image';
      info = { mimetype: file.type, size: file.size };
    } else if (file.type.startsWith('audio/')) {
      msgtype = 'm.audio';
      info = { mimetype: file.type, size: file.size, duration: 0 };
    } else {
      info = { mimetype: file.type, size: file.size };
    }

    // ✅ Создаём временное сообщение
    tmpId = `~file_${roomId}:${Date.now()}.${Math.random().toString(36).substr(2, 5)}`;
    const currentUserId = getCurrentUserId();
    const me = senderNames.current.get(currentUserId) || currentUserId.split(':')[0].substring(1);
    const fileUrl = normalizeAvatarUrl(contentUri, roomId);

    const tmpMsg = {
      id: tmpId,
      position: 'right',
      title: me,
      date: new Date().toLocaleString(),
      type: msgtype === 'm.image' ? 'photo' : (msgtype === 'm.audio' ? 'audio' : 'file'),
      text: file.name,
      data: {
        url: fileUrl,
        size: file.size,
        mimeType: file.type,
        ...(msgtype === 'm.image' && { uri: fileUrl }),
        ...(msgtype === 'm.audio' && { src: fileUrl }),
      },
      ...(msgtype !== 'm.image' && { fileURL: fileUrl }),
      ...(msgtype === 'm.audio' && { audioSrc: fileUrl }),
    };
    setMessages(prev => [...prev, tmpMsg]);
    processedEventIds.current.add(tmpId);

    const result = await matrixClient.current.sendMessage(roomId, null, {
      msgtype,
      body: file.name,
      url: contentUri,
      info,
    });

    // ✅ Обновляем id на реальный event_id
    if (result?.event_id) {
      setMessages(prev =>
        prev.map(m => (m.id === tmpId ? { ...m, id: result.event_id } : m))
      );
      processedEventIds.current.add(result.event_id);
      processedEventIds.current.delete(tmpId);
    } else {
      throw new Error('No event_id in response');
    }

    archiveMessage({
      getContent: () => ({ body: file.name, msgtype, url: contentUri }),
      getSender: () => currentUserId,
      getId: () => result?.event_id ?? '',
      getDate: () => new Date(),
    });
  } catch (err) {
    console.error('[sendFile] error', err);
    setError('Не удалось отправить файл');
    setTimeout(() => setError(null), 3000);
    // Удаляем временное сообщение при ошибке
    if (tmpId) {
      setMessages(prev => prev.filter(m => m.id !== tmpId));
      processedEventIds.current.delete(tmpId);
    }
  } finally {
    setSendingInProgress(false);
  }
};

  const sendAudio = async (audioBlob) => {
  if (!matrixClient.current || isLoading) return;
  let tmpId = null;
  try {
    setSendingInProgress(true);
    const fileName = `voice_${Date.now()}.webm`;
    const file = new File([audioBlob], fileName, { type: 'audio/webm' });
    const contentUri = await uploadContent(file);

    // ✅ Создаём временное сообщение
    tmpId = `~audio_${roomId}:${Date.now()}.${Math.random().toString(36).substr(2, 5)}`;
    const currentUserId = getCurrentUserId();
    const me = senderNames.current.get(currentUserId) || currentUserId.split(':')[0].substring(1);
    const audioSrc = normalizeAvatarUrl(contentUri, roomId);

    const tmpMsg = {
      id: tmpId,
      position: 'right',
      title: me,
      date: new Date().toLocaleString(),
      type: 'audio',
      text: 'Голосовое сообщение',
      audioSrc,
      data: { url: audioSrc, size: audioBlob.size, src: audioSrc },
    };
    setMessages(prev => [...prev, tmpMsg]);
    processedEventIds.current.add(tmpId);

    const result = await matrixClient.current.sendMessage(roomId, null, {
      msgtype: 'm.audio',
      body: 'Голосовое сообщение',
      url: contentUri,
      info: { mimetype: 'audio/webm', size: audioBlob.size, duration: 0 },
    });

    // ✅ Обновляем id на реальный event_id
    if (result?.event_id) {
      setMessages(prev =>
        prev.map(m => (m.id === tmpId ? { ...m, id: result.event_id } : m))
      );
      processedEventIds.current.add(result.event_id);
      processedEventIds.current.delete(tmpId);
    } else {
      throw new Error('No event_id in response');
    }

    archiveMessage({
      getContent: () => ({ body: 'Голосовое сообщение', msgtype: 'm.audio', url: contentUri }),
      getSender: () => currentUserId,
      getId: () => result?.event_id ?? '',
      getDate: () => new Date(),
    });
  } catch (err) {
    console.error('[sendAudio] error', err);
    setError('Не удалось отправить голосовое сообщение');
    setTimeout(() => setError(null), 3000);
    // Удаляем временное сообщение при ошибке
    if (tmpId) {
      setMessages(prev => prev.filter(m => m.id !== tmpId));
      processedEventIds.current.delete(tmpId);
    }
  } finally {
    setSendingInProgress(false);
  }
};

  const sendMessage = async (text) => {
    if (!text.trim() || !matrixClient.current || sendingInProgress || isLoading) return;
    let tmpId = null;
    try {
      tmpId = `~!${roomId}:${Date.now()}.${Math.random().toString(36).substr(2, 5)}`;
      const currentUserId = getCurrentUserId();
      const me = senderNames.current.get(currentUserId) || currentUserId.split(':')[0].substring(1);

      const tmpMsg = {
        id: tmpId,
        position: 'right',
        title: me,
        date: new Date().toLocaleString(),
        type: 'text',
        text: text.trim(),
      };
      setMessages(prev => [...prev, tmpMsg]);
      processedEventIds.current.add(tmpId);

      const result = await matrixClient.current.sendEvent(roomId, 'm.room.message', {
        msgtype: 'm.text',
        body: text.trim(),
      });

      if (result?.event_id) {
        setMessages(prev =>
          prev.map(m => (m.id === tmpId ? { ...m, id: result.event_id } : m))
        );
        processedEventIds.current.add(result.event_id);
        processedEventIds.current.delete(tmpId);
      } else {
        throw new Error('No event_id in response');
      }

      archiveMessage({
        getContent: () => ({ body: text.trim(), msgtype: 'm.text' }),
        getSender: () => currentUserId,
        getId: () => result.event_id,
        getDate: () => new Date(),
      });
    } catch (err) {
      console.error('[sendMessage] error', err);
      setError('Не удалось отправить сообщение');
      setTimeout(() => setError(null), 3000);
      if (tmpId) {
        setMessages(prev => prev.filter(m => m.id !== tmpId));
        processedEventIds.current.delete(tmpId);
      }
    }
  };

  const handleDeleteMessage = async (message) => {
    const token = getMatrixToken();
    if (!token) return;
    setMessages(prev => prev.filter(m => m.id !== message.id));
    processedEventIds.current.delete(message.id);

    try {
      await fetch(
        `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/redact/${encodeURIComponent(message.id)}/txn${Date.now()}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reason: 'User removed message' }),
        }
      );
    } catch (err) {
      console.error('Redaction request failed', err);
      setMessages(prev => [...prev, message]);
      processedEventIds.current.add(message.id);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && e.target.value.trim() && !sendingInProgress) {
      sendMessage(e.target.value);
      e.target.value = '';
    }
  };

  const handleSendFiles = (files) => {
    if (sendingInProgress) return;
    files.forEach(file => sendFile(file));
  };

  const handleSendAudio = (audioBlob) => {
    if (sendingInProgress) return;
    sendAudio(audioBlob);
  };

  const downloadFile = async (fileUrl, fileName) => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      setError('Не авторизован');
      return;
    }
    try {
      const response = await fetch(fileUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      saveAs(blob, fileName);
    } catch (err) {
      console.error('Download error', err);
      setError('Не удалось скачать файл');
    }
  };

  const handleMessageClick = (message) => {
    if (message.type === 'photo' && message.data?.uri) {
      window.open(message.data.uri, '_blank');
      return;
    }
    const fileUrl = message.data?.url || message.fileURL;
    if ((message.type === 'file' || message.type === 'audio') && fileUrl) {
      const fileName = message.text || (message.type === 'audio' ? 'audio.webm' : 'file');
      downloadFile(fileUrl, fileName);
    }
  };

  const fetchCompanionInfoViaHttp = async (token, roomId, signal) => {
    try {
      const membersUrl = `${MATRIX_HOME}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`;
      const membersRes = await fetch(membersUrl, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (!membersRes.ok) throw new Error('Failed to fetch members');
      const membersData = await membersRes.json();
      const activeMembers = membersData.chunk.filter((m) => m.membership !== 'leave');
      const currentUserId = getCurrentUserId();
      if (!currentUserId) { setCompanionName('Собеседник'); return; }
      const companion = activeMembers.find((m) => m.state_key !== currentUserId);
      companionUserIdRef.current = companion?.state_key || null;
      if (!companion) {
        setCompanionName('Нет собеседника');
        setCompanionAvatar('/default-avatar.png');
        setCompanionStatus('');
        return;
      }

      const profileUrl = `${MATRIX_HOME}/_matrix/client/v3/profile/${encodeURIComponent(companion.state_key)}`;
      const profileRes = await fetch(profileUrl, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      let displayName = companion.state_key.split(':')[0].substring(1);
      let avatarMxc = null;
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        displayName = profileData.displayname || displayName;
        avatarMxc = profileData.avatar_url || null;
      } else {
        displayName = companion.content?.displayname || displayName;
        avatarMxc = companion.content?.avatar_url || null;
      }
      setCompanionName(displayName);
      setCompanionAvatar(normalizeAvatarUrl(avatarMxc, roomId));
      try {
        const presenceUrl = `${MATRIX_HOME}/_matrix/client/v3/presence/${encodeURIComponent(companion.state_key)}/status`;
        const presenceRes = await fetch(presenceUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        if (presenceRes.ok) {
          const presenceData = await presenceRes.json();
          setCompanionStatus(presenceData.presence === 'online' ? 'В сети' : 'Был недавно');
        } else {
          setCompanionStatus('Не в сети');
        }
      } catch {
        setCompanionStatus('Не в сети');
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.warn('[fetchCompanionInfoViaHttp]', err);
      setCompanionName('Собеседник');
      setCompanionAvatar('/default-avatar.png');
      setCompanionStatus('');
    }
  };

  const subscribeToPresence = (client, companionUserId) => {
    if (!companionUserId) return;
    client.on('User.presence', (event, user) => {
      if (user.userId === companionUserId) {
        setCompanionStatus(user.presence === 'online' ? 'В сети' : 'Был недавно');
      }
    });
  };

  const subscribeToProfileChanges = (client, companionUserId) => {
    if (!companionUserId) return;
    client.on('Room.timeline', async (event, room) => {
      if (room.roomId !== roomId) return;
      if (event.getType() === 'm.room.member' && event.getStateKey() === companionUserId) {
        const token = getMatrixToken();
        if (token) {
          const profileUrl = `${MATRIX_HOME}/_matrix/client/v3/profile/${encodeURIComponent(companionUserId)}`;
          const res = await fetch(profileUrl, { headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) {
            const profile = await res.json();
            setCompanionName(profile.displayname || companionUserId.split(':')[0].substring(1));
            setCompanionAvatar(normalizeAvatarUrl(profile.avatar_url, roomId));
          }
        }
      }
    });
  };

  const sendReadReceipt = async () => {
    if (!matrixClient.current || !roomId) return;
    try {
      const room = matrixClient.current.getRoom(roomId);
      if (room && room.timeline && room.timeline.length) {
        const lastEvent = room.timeline[room.timeline.length - 1];
        if (lastEvent && lastEvent.getId()) {
          await matrixClient.current.sendReadReceipt(lastEvent);
          window.dispatchEvent(new CustomEvent('clear-unread', { detail: { roomId } }));
        }
      }
    } catch (err) {
      console.warn('Failed to send read receipt', err);
    }
  };

  const handleOpenFileModal = (title, items, type) => {
    chatInfoWasOpenRef.current = chatInfoActive;
    if (chatInfoActive) setChatInfoActive(false);
    setFileModalProps({ title, items, type });
  };

  const closeFileModal = () => {
    setFileModalProps(null);
    if (chatInfoWasOpenRef.current) {
      setChatInfoActive(true);
      chatInfoWasOpenRef.current = false;
    }
  };

  const toggleChatInfo = () => {
    chatInfoWasOpenRef.current = false;
    setChatInfoActive(!chatInfoActive);
  };

  const handleRoomAvatarUpdate = (newAvatarMxc) => {
    setRoomAvatar(normalizeAvatarUrl(newAvatarMxc, roomId));
  };

  const handleMemberCountChange = (newCount, updatedMembers) => {
    setMemberCount(newCount);
    if (updatedMembers) {
      setMembers(updatedMembers);
    }
  };

  useEffect(() => {
    const handleRoomNameUpdate = (event) => {
      if (event.detail.roomId === roomId) {
        setRoomName(event.detail.newName);
      }
    };
    window.addEventListener('room-name-updated', handleRoomNameUpdate);
    return () => window.removeEventListener('room-name-updated', handleRoomNameUpdate);
  }, [roomId]);

  useEffect(() => {
    const handleProfileUpdated = (e) => {
      const { userId, displayName } = e.detail;
      if (userId) {
        senderNames.current.set(userId, displayName);
        setMessages(prev => prev.map(msg => ({
          ...msg,
          title: senderNames.current.get(msg.title) || msg.title
        })));
      }
    };
    window.addEventListener('profile-updated', handleProfileUpdated);
    return () => window.removeEventListener('profile-updated', handleProfileUpdated);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const token = getMatrixToken();
    if (!token) { setError('Нет доступа к Matrix'); setIsLoading(false); return; }
    const client = initClient();
    if (!client) { setError('Не удалось инициализировать клиент'); setIsLoading(false); return; }
    matrixClient.current = client;

    let isMounted = true;
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const signal = abortController.signal;

    const setup = async () => {
      try {
        setIsLoading(true);
        const history = await loadHistoryViaHttp(token, roomId, signal);
        if (isMounted) setMessages(history);
        await client.joinRoom(roomId);
        const room = client.getRoom(roomId);
        let currentRoomName = room?.name || roomId;
        if (room && room.name) setRoomName(room.name);
        else setRoomName(roomId);

        const roomDetails = await getRoom(roomId);
        setRoomAvatar(normalizeAvatarUrl(roomDetails.data.room?.avatar_url, roomId));
        if (roomDetails.data.room?.name) {
          setRoomName(roomDetails.data.room.name);
          currentRoomName = roomDetails.data.room.name;
        }

        const direct = roomDetails.data.is_direct;
        if (direct !== undefined) setIsGroup(!direct);
        if (roomDetails.data.is_creator !== undefined) setIsCreator(roomDetails.data.is_creator);

        // ✅ Теперь fetchMembers точно выполнится, так как внутри нет проверки isGroup
        if (!direct) {
          await fetchMembers();
        }

        if (direct) {
          await fetchCompanionInfoViaHttp(token, roomId, signal);
        } else {
          roomDisplayNameRef.current = currentRoomName;
        }

        client.startClient({ initialSyncLimit: 20 });
        isSyncingRef.current = true;

        if (companionUserIdRef.current) {
          subscribeToPresence(client, companionUserIdRef.current);
          subscribeToProfileChanges(client, companionUserIdRef.current);
        } else {
          setTimeout(() => {
            if (companionUserIdRef.current) {
              subscribeToPresence(client, companionUserIdRef.current);
              subscribeToProfileChanges(client, companionUserIdRef.current);
            }
          }, 2000);
        }

        client.on('Room.redaction', (redactionEvent, room) => {
          if (room.roomId !== roomId) return;
          const redactedEventId = redactionEvent.event.redacts;
          if (redactedEventId) {
            setMessages(prev => prev.filter(m => m.id !== redactedEventId));
            processedEventIds.current.delete(redactedEventId);
          }
        });

        client.on('Room.timeline', async (event, room, toStartOfTimeline) => {
          if (room.roomId !== roomId) return;

          // Автоматически обновляем список участников при любых изменениях членства
          if (event.getType() === 'm.room.member') {
            fetchMembers();
            return;
          }

          if (event.getType() === 'm.room.message') {
            const sender = event.getSender();
            if (sender === getCurrentUserId()) return;
            archiveMessage(event);
          }

          if (toStartOfTimeline) return;

          const eventId = event.getId ? event.getId() : event.event_id;
          if (eventId && processedEventIds.current.has(eventId)) return;

          const currentUserId = getCurrentUserId();
          const sender = event.getSender();
          if (sender && !senderNames.current.has(sender)) {
            await fetchSenderName(sender);
          }
          const formatted = formatMatrixEvent(event, currentUserId);
          if (formatted) {
            if (eventId) processedEventIds.current.add(eventId);
            setMessages(prev => {
              if (prev.some(m => m.id === formatted.id)) return prev;
              if (formatted.position === 'right') {
                const tmpIndex = prev.findIndex(m => m.id.startsWith('~tmp_') && m.text === formatted.text);
                if (tmpIndex !== -1) {
                  const updated = [...prev];
                  updated[tmpIndex] = { ...formatted, id: formatted.id };
                  return updated;
                }
              }
              return [...prev, formatted];
            });
          }
        });

        client.on("Room.myMembership", (room, membership) => {
          if (room.roomId === roomId) {
            // ничего не делаем
          }
          if (membership === "invite") {
            client.joinRoom(room.roomId)
              .then(() => console.log("Joined invited room", room.roomId))
              .catch(err => console.error("Failed to join room", err));
          }
        });

        setIsLoading(false);
        setTimeout(() => sendReadReceipt(), 500);
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.error('[setup]', err);
        if (isMounted) setError('Ошибка загрузки чата');
        setIsLoading(false);
      }
    };
    setup();

    return () => {
      isMounted = false;
      if (matrixClient.current && roomId) {
        try {
          const room = matrixClient.current.getRoom(roomId);
          if (room?.timeline?.length) {
            const lastEvent = room.timeline[room.timeline.length - 1];
            if (lastEvent?.getId()) {
              matrixClient.current.sendReadReceipt(lastEvent).catch(() => {});
            }
          }
        } catch (e) {}
      }
      window.dispatchEvent(new CustomEvent('clear-unread', { detail: { roomId } }));

      abortController.abort();
      if (matrixClient.current && isSyncingRef.current) {
        matrixClient.current.stopClient();
        isSyncingRef.current = false;
        matrixClient.current.removeAllListeners();
      }
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current.src = '';
      }
    };
  }, [roomId, fetchMembers]);

  if (!getMatrixToken()) return <div className="chat-error"><p>Нет доступа к Matrix</p><button onClick={() => navigate('/')}>Вернуться к списку чатов</button></div>;
  if (isLoading) return <div className="chat-loading">Загрузка чата...</div>;
  if (error) return <div className="chat-error"><p>{error}</p><button onClick={() => navigate('/')}>Назад</button></div>;

  return (
    <div className="chat-area">
      <Companion
        name={isGroup ? roomName : companionName}
        avatar={isGroup ? roomAvatar : companionAvatar}
        status={isGroup ? `${memberCount} участников` : companionStatus}
        onCompanionClick={toggleChatInfo}
        onCallClick={() => setCallActive(!callActive)}
        onInviteClick={() => setInviteModalOpen(true)}
        isGroup={isGroup}
      />
      <div className="messages-wrapper">
        <CustomMessageList
          dataSource={messages}
          onMessageClick={handleMessageClick}
          onDeleteMessage={handleDeleteMessage}
        />
      </div>
      <Input
        placeholder={sendingInProgress ? "Отправка..." : "Type here..."}
        className="chat-input"
        onKeyPress={handleKeyPress}
        disabled={sendingInProgress}
        leftButtons={<VoiceRecorder onSendAudio={handleSendAudio} />}
        rightButtons={<FileUploader onSendFiles={handleSendFiles} />}
      />
      {chatInfoActive && (
        <ChatInfo
          onChatInfoClick={toggleChatInfo}
          roomId={roomId}
          roomName={roomName}
          roomAvatar={roomAvatar}
          companionName={companionName}
          companionAvatar={companionAvatar}
          companionStatus={companionStatus}
          messages={messages}
          onOpenFileModal={handleOpenFileModal}
          onCallClick={() => setCallActive(!callActive)}
          isGroup={isGroup}
          isCreator={isCreator}
          isAdmin={isAdmin}
          matrixClient={matrixClient.current}
          onRoomDeleted={() => navigate('/')}
          onRoomNameUpdate={(newName) => setRoomName(newName)}
          onRoomAvatarUpdate={handleRoomAvatarUpdate}
          members={members}
          memberCount={memberCount}
          onMemberCountChange={handleMemberCountChange}
          onRefreshMembers={fetchMembers}
        />
      )}
      {callActive && <Call userName={companionName} userAvatar={companionAvatar} onCallClick={() => setCallActive(false)} />}
      {inviteModalOpen && (
        <InviteUserModal
          roomId={roomId}
          onClose={() => setInviteModalOpen(false)}
          members={members}
          allContacts={[]}
          onInvited={fetchMembers}
        />
      )}
      {fileModalProps && (
        <FileListModal
          title={fileModalProps.title}
          items={fileModalProps.items}
          type={fileModalProps.type}
          onClose={closeFileModal}
          onDownloadFile={downloadFile}
        />
      )}
    </div>
  );
}