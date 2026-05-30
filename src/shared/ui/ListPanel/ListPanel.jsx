import './ListPanel.css';

export default function ListPanel({ top, center, bottom }) {
  return (
    <div className="list-panel">
      <div className="list-panel__top" style={{display: !top ? 'none' : 'block'}}>{top}</div>
      <div className="list-panel__center">{center}</div>
      <div className="list-panel__bottom">{bottom}</div>
    </div>
  );
}