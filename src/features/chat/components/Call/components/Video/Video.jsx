import { useEffect, useRef } from 'react';
import './Video.css';

export default function Video({ localStream, isVideoEnabled, muted = true, remoteStream = null }) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream instanceof MediaStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isVideoEnabled]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream instanceof MediaStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  return (
    <div className="video-container">
      {remoteStream ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="video-stream"
        />
      ) : (
        <div className="remote-video-placeholder companion">
          <span>Видео собеседника (заглушка)</span>
        </div>
      )}

      {localStream && isVideoEnabled ? (
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted={muted}
          className="local-video"
        />
      ) : (
        <div className="remote-video-placeholder me">
          <span>Моё видео (выключено)</span>
        </div>
      )}
    </div>
  );
}