import { useState } from 'react';
import Button from '../../../../../../shared/ui/Button/Button';
import ListPanel from '../../../../../../shared/ui/ListPanel/ListPanel';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import ContactsList from './components/ContactsList/ContactsList';
import './Contacts.css';

export default function Contacts({ onClose }) {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <>
      <Overlay onClick={onClose} />
      <div className="contacts-container">
        <ListPanel
          center={<ContactsList key={refreshKey} />}
          bottom={
            <div className="contacts-bottom">
              <Button text="Закрыть" onClick={onClose} />
            </div>
          }
        />
      </div>
    </>
  );
}