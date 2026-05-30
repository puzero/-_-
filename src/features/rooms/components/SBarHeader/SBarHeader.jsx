import { Input } from 'react-chat-elements';
import Icon from '../../../../shared/ui/Icon/Icon';
import './SBarHeader.css';

export default function SBarHeader({ searchValue, onSearchChange, placeholder = "Найти кого-то", onSearchClick }) {
  return (
    <div className="container-header">
      <Input
        placeholder={placeholder}
        minHeight={0}
        className="side-bar-input"
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <Icon src="/icons/search.svg" onClick={onSearchClick} />
    </div>
  );
}