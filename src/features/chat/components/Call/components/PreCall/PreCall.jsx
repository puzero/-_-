import './PreCall.css';
import Cross from '../../../../../../shared/ui/Cross/Cross';
import Person from '../../../../../../shared/ui/Person/Person';
import Button from '../../../../../../shared/ui/Button/Button';

export default function PreCall({ userName, userAvatar, onAudioCall, onVideoCall, onClose }) {
  return (
    <div className="call-container" onClick={(e) => e.stopPropagation()}>
      <Cross onClick={onClose} />
      <Person
        name={userName}
        avatar={userAvatar}
        width="150px"
        height="150px"
        marginBottom="70px"
      />
      <div className="call-buttons">
        <Button src="/icons/phone-call.svg" text="аудиовызов" color="green" onClick={onAudioCall} />
        <Button src="/icons/exit.svg" text="отмена" color="black" onClick={onClose} />
        <Button src="/icons/mode-portrait.svg" text="видеовызов" color="blue" onClick={onVideoCall} />
      </div>
    </div>
  );
}