import { useRef, useEffect } from 'react';
import { saveAs } from 'file-saver';
import { useMediaBlob } from '../../../../shared/hooks/useMediaBlob';
import './CustomMessageList.css';

function SecureImage({ url, alt, className, onClick }) {
  const blobUrl = useMediaBlob(url);
  if (!blobUrl) return <div className="custom-message-loading">Загрузка изображения...</div>;
  return <img src={blobUrl} alt={alt} className={className} onClick={onClick} />;
}

function SecureAudio({ url }) {
  const blobUrl = useMediaBlob(url);
  if (!blobUrl) return <div className="custom-message-loading">Загрузка аудио...</div>;
  return (
    <audio controls className="custom-message-audio">
      <source src={blobUrl} />
    </audio>
  );
}

export default function CustomMessageList({ dataSource, onMessageClick, onDeleteMessage }) {
  const messagesEndRef = useRef(null);
  const currentUserId = localStorage.getItem('matrix_user_id');
  const currentUsername = currentUserId ? currentUserId.split(':')[0].substring(1) : '';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [dataSource]);

  const highlightMentions = (text) => {
    if (!text || !currentUsername) return text;
    const regex = new RegExp(`(@${currentUsername})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  };

  const handleFileDownload = async (message) => {
    const fileUrl = message.data?.url || message.fileURL;
    if (!fileUrl) return;
    const token = localStorage.getItem('access_token');
    if (!token) return;
    try {
      const response = await fetch(fileUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      saveAs(blob, message.text || 'file');
    } catch (err) {
      console.error('Download error', err);
    }
  };

  const isOwnMessage = (message) => {
    const myId = localStorage.getItem('matrix_user_id');
    if (!myId) return false;
    // title – это displayName или локальная часть sender
    // надёжнее сверять position, но position зависит от currentUserId, переданного при форматировании
    // поэтому используем position, который у своих сообщений 'right'
    return message.position === 'right';
  };

  const renderContent = (message) => {
    switch (message.type) {
      case 'text':
        return (
          <div
            className="custom-message-text"
            dangerouslySetInnerHTML={{ __html: highlightMentions(message.text) }}
          />
        );
      case 'photo':
        return (
          <SecureImage
            url={message.data?.uri}
            alt=""
            className="custom-message-photo"
            onClick={() => onMessageClick?.(message)}
          />
        );
      case 'audio':
        return <SecureAudio url={message.audioSrc || message.data?.src} />;
      case 'file':
        return (
          <div className="custom-message-file" onClick={() => handleFileDownload(message)}>
            📎 {message.text}
          </div>
        );
      default:
        return <div className="custom-message-text">{message.text || 'Сообщение'}</div>;
    }
  };

  return (
    <div className="custom-message-list">
      {dataSource.map((msg) => (
        <div key={msg.id} className={`custom-message-item custom-message-item-${msg.position}`}>
          <div className="custom-message-avatar">{msg.title?.[0]?.toUpperCase() || '?'}</div>
          <div className="custom-message-bubble">
            <div className="custom-message-header">
              <span className="custom-message-title">{msg.title}</span>
              {isOwnMessage(msg) && (
                <button
                  className="custom-message-delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteMessage?.(msg);
                  }}
                  title="Удалить сообщение"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="custom-message-content" onClick={() => onMessageClick?.(msg)}>
              {renderContent(msg)}
            </div>
            <div className="custom-message-date">{msg.date}</div>
          </div>
        </div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
}