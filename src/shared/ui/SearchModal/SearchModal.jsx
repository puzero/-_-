import { useState } from 'react';
import Overlay from '../Overlay/Overlay';
import Button from '../Button/Button';
import Cross from '../Cross/Cross';
import { searchMessages } from '../../../api/rooms';
import './SearchModal.css';

export default function SearchModal({ onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const response = await searchMessages(query);
      setResults(response.data.results || []);
    } catch (err) {
      console.error(err);
      setError('Ошибка поиска');
    } finally {
      setLoading(false);
    }
  };

  const handleResultClick = (roomId) => {
    window.location.href = `/chat/${encodeURIComponent(roomId)}`;
    onClose();
  };

  const formatDate = (ts) => {
    return new Date(ts).toLocaleString();
  };

  return (
    <>
      <div className="search-modal">
        <div className="search-modal-header">
          <h3>Поиск сообщений</h3>
          <Cross onClick={onClose} />
        </div>
        <div className="search-modal-body">
          <div className="search-input-group">
            <input
              type="text"
              placeholder="Введите слово для поиска..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button text="Искать" onClick={handleSearch} disabled={loading} />
          </div>
          {loading && <div className="search-loading">Поиск...</div>}
          {error && <div className="search-error">{error}</div>}
          <div className="search-results">
            {results.map((result, idx) => (
              <div key={idx} className="search-result-item" onClick={() => handleResultClick(result.room_id)}>
                <div className="result-sender">{result.sender}</div>
                <div className="result-body">{result.body}</div>
                <div className="result-date">{formatDate(result.timestamp)}</div>
              </div>
            ))}
            {results.length === 0 && !loading && query && <div className="no-results">Ничего не найдено</div>}
          </div>
        </div>
      </div>
      <Overlay onClick={onClose} />
    </>
  );
}