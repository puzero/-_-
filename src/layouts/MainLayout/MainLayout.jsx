import { Outlet } from "react-router-dom";
import LeftPanel from "../../features/leftpanel/LeftPanel";
import Rooms from "../../features/rooms/Rooms";
import './MainLayout.css';

export default function MainLayout() {
  return (
    <div className="main-layout">
      <LeftPanel width="5%" />
      <Rooms width="25%" />
      <div className="chat-panel">
        <Outlet />
      </div>
    </div>
  );
}