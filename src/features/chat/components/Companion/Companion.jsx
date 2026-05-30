import './Companion.css';
import IconsContainer from '../../../../shared/ui/IconsContainer/IconsContainer';
import Icon from '../../../../shared/ui/Icon/Icon';
import Person from '../../../../shared/ui/Person/Person';

export default function Companion({
  name,
  avatar,
  status,
  onCallClick,
  onCompanionClick,
  onInviteClick,
  isGroup = false,
}) {
  const avatarUrl = (avatar && avatar.trim() !== '') ? avatar : '/default-avatar.png';
  console.log('[Companion] received avatar prop:', avatar, '=> using:', avatarUrl);

  const displayName = name || 'Собеседник';
  const displayStatus = status || 'Не в сети';

  return (
    <div className="companion-container">
      <Person
        name={displayName}
        avatar={avatarUrl}
        status={displayStatus}
        direction="row"
        onClick={onCompanionClick}
      />
      <IconsContainer
        icons={
          <>
            {isGroup && (
              <Icon src="/icons/add-user.svg" onClick={onInviteClick} title="Пригласить" />
            )}
            <Icon src="/icons/phone-call.svg" onClick={onCallClick} />
          </>
        }
      />
    </div>
  );
}