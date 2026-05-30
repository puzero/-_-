import ListItem from '../../../../../../shared/ui/ListItem/ListItem';

export default function MessageStats({ stats, onStatClick, className = '' }) {
  const statsConfig = [
    { key: 'text', label: 'Текстовых сообщений', icon: '/icons/message.svg' },
    { key: 'audio', label: 'Голосовых сообщений', icon: '/icons/microphone.svg' },
    { key: 'photo', label: 'Изображений', icon: '/icons/image.svg' },
    { key: 'file', label: 'Файлов', icon: '/icons/document.svg' },
  ];

  const items = statsConfig.map((item) => ({
    title: stats[item.key]?.toString() ?? '0',
    text: item.label,
    icon: item.icon,
    key: item.key,
  }));

  return (
    <div className={`message-stats ${className}`}>
      {items.map((item, idx) => (
        <div key={idx} onClick={() => onStatClick?.(item.key)} style={{ cursor: 'pointer' }}>
          <ListItem
            title={item.title}
            text={item.text}
            icon={item.icon}
            direction="row"
            marginLeftItem="35px"
            marginLeftText="30px"
          />
        </div>
      ))}
    </div>
  );
}