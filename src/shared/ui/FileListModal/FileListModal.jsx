import { useState, useRef, useEffect } from 'react';
import './FileListModal.css';
import Cross from '../Cross/Cross';
import Overlay from '../Overlay/Overlay';

export default function FileListModal({ title, items, type, onClose, onDownloadFile }) {
  const [playingId, setPlayingId] = useState(null);
  const audioRefs = useRef({});

  const stopOthers = (currentId) => {
    Object.keys(audioRefs.current).forEach(id => {
      if (id !== currentId && audioRefs.current[id]) {
        audioRefs.current[id].pause();
        audioRefs.current[id].currentTime = 0;
      }
    });
  };

  const handlePlayPause = (itemId, audioUrl) => {
    const audio = audioRefs.current[itemId];
    if (!audio) return;

    if (playingId === itemId && !audio.paused) {
      audio.pause();
      setPlayingId(null);
    } else {
      stopOthers(itemId);
      if (audio.src !== audioUrl) audio.src = audioUrl;
      audio.play().catch(err => console.warn('Playback failed', err));
      setPlayingId(itemId);
    }
  };

  const formatSize = (size) => {
    if (!size) return '';
    if (typeof size === 'number') {
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
      return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    }
    return size;
  };

  useEffect(() => {
    return () => {
      Object.values(audioRefs.current).forEach(audio => {
        if (audio) {
          audio.pause();
          audio.src = '';
        }
      });
    };
  }, []);

  return (
    <>
      <div className="file-list-modal">
        <div className="file-list-modal-header">
          <h3>{title}</h3>
          <Cross onClick={onClose} />
        </div>
        <div className="file-list-modal-content">
          {items.length === 0 && <p className="empty-message">Нет элементов</p>}
          {items.map((item, idx) => {
            const itemId = `${item.url || item.name}-${idx}`;
            const isPlaying = playingId === itemId;

            return (
              <div key={idx} className="file-list-item">
                <div className="file-list-icon">
                  {item.type === 'photo' && item.thumbnail && (
                    <img src={item.thumbnail} alt="" className="file-thumbnail" onClick={() => window.open(item.url || item.thumbnail, '_blank')} />
                  )}
                  {item.type === 'audio' && <span className="file-emoji">🎵</span>}
                  {item.type === 'file' && <span className="file-emoji">📎</span>}
                  {(!item.type || item.type === 'text') && <span className="file-emoji">📄</span>}
                </div>
                <div className="file-info">
                  <div className="file-name">{item.name || 'Файл'}</div>
                  {item.date && <div className="file-date">{item.date}</div>}
                  {item.size && <div className="file-size">{formatSize(item.size)}</div>}
                  {item.type === 'text' && item.text && <div className="file-text-preview">{item.text.slice(0, 100)}…</div>}
                </div>
                <div className="file-actions">
                  {item.type === 'audio' && item.url && (
                    <>
                      <button className="play-btn" onClick={() => handlePlayPause(itemId, item.url)}>
                        {isPlaying ? '⏸ Пауза' : '▶ Воспроизвести'}
                      </button>
                      <audio ref={el => audioRefs.current[itemId] = el} onEnded={() => setPlayingId(null)} style={{ display: 'none' }} />
                    </>
                  )}
                  {item.type === 'file' && onDownloadFile && (
                    <button className="download-btn" onClick={() => onDownloadFile(item.url, item.name)}>Скачать</button>
                  )}
                  {item.type === 'photo' && item.url && (
                    <button className="view-btn" onClick={() => window.open(item.url, '_blank')}>Открыть</button>
                  )}
                  {item.type === 'text' && (
                    <button className="copy-btn" onClick={() => navigator.clipboard.writeText(item.text || item.name)}>Копировать</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <Overlay onClick={onClose} />
    </>
  );
}