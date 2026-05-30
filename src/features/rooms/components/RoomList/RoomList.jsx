// features/rooms/components/RoomList/RoomList.jsx
import './RoomList.css';

export default function RoomList({ rooms, onRoomClick }) {
  return (
    <div className="room-list">
      {rooms.map((room) => (
        <div
          key={room.id}
          className="room-item"
          onClick={() => onRoomClick(room)}
        >
          <img
            src={room.avatar}
            alt={room.title}
            className="room-avatar"
          />
          <div className="room-info">
            <div className="room-top">
              <span className="room-title">{room.title}</span>
              {room.date && <span className="room-date">{room.date}</span>}
            </div>
            <div className="room-bottom">
              <span className="room-subtitle">{room.subtitle}</span>
              {room.unread > 0 && (
                <span className="room-unread">{room.unread}</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}