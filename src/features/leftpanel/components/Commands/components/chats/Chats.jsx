import { useState, useEffect } from 'react';
import Button from '../../../../../../shared/ui/Button/Button';
import ListPanel from '../../../../../../shared/ui/ListPanel/ListPanel';
import Overlay from '../../../../../../shared/ui/Overlay/Overlay';
import Rooms from '../../../../../rooms/Rooms';
import './Chats.css';

export default function Chats({ onClose, onCreateRoom }) {
  return (
    <>
      <Overlay onClick={onClose} />
      <div className="chats-container">
        <ListPanel
          center={<Rooms />}
          bottom={
            <>
              <Button text="Создать чат" onClick={onCreateRoom} />
              <Button text="Закрыть" onClick={onClose} />
            </>
          }
        />
      </div>
    </>
  );
}