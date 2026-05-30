import { useState } from 'react'
import Overlay from '../../shared/ui/Overlay/Overlay'
import Commands from './components/Commands/Commands'
import Exit from './components/Exit/Exit';
import './LeftPanel.css'

export default function LeftPanel({width}){

  const [CommandsActive, setCommandsActive] = useState(false);


  const styles = {
    width: width
  }

  function handleCommands() {
    setCommandsActive(!CommandsActive);
  }

  function exit(){
    setCommandsActive(false);
  }

    return (
        <div className="left-panel" style={styles}>
          <Commands onClick={handleCommands} active={CommandsActive}/>
          <Exit/>
          {(CommandsActive) && <Overlay onClick={() => exit()}/> }
        </div>
    )
}