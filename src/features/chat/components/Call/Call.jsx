import './Call.css';
import Overlay from '../../../../shared/ui/Overlay/Overlay';
import Person from '../../../../shared/ui/Person/Person';
import Video from './components/Video/Video';
import PreCall from './components/PreCall/PreCall';
import Button from '../../../../shared/ui/Button/Button';
import { useEffect, useState, useRef } from 'react';

export default function Call({ onCallClick, userName = "Алексей", userAvatar = "https://via.placeholder.com/96" }) {
  const [preCallActive, setPreCallActive] = useState(true);
  const [callType, setCallType] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const streamRef = useRef(null);

  const displayName = userName;
  const displayAvatar = userAvatar;
  const displayStatus = "В сети";

  useEffect(() => {
    if (!callType) return;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    const constraints = {
      audio: true,
      video: callType === 'video'
    };

    navigator.mediaDevices.getUserMedia(constraints)
      .then(stream => {
        streamRef.current = stream;
        setLocalStream(stream);
        if (callType === 'video') setIsVideoEnabled(true);
        else setIsVideoEnabled(false);
        setIsMuted(false);
      })
      .catch(err => {
        console.error('Ошибка доступа к медиа:', err);
        if (callType === 'video') {
          setCallType('audio');
        } else {
          handleClose();
        }
      });

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [callType]);

  const handleAudioCall = () => {
    setCallType('audio');
    setPreCallActive(false);
  };

  const handleVideoCall = () => {
    setCallType('video');
    setPreCallActive(false);
  };

  const handleClose = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (onCallClick) onCallClick();
  };

  const toggleMute = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (callType === 'audio') {
      setCallType('video');
    } else {
      if (streamRef.current) {
        const videoTrack = streamRef.current.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.enabled = !videoTrack.enabled;
          setIsVideoEnabled(videoTrack.enabled);
        } else {
          setCallType('video');
        }
      }
    }
  };

  if (preCallActive) {
    return (
      <>
        <PreCall
          userName={userName}
          userAvatar={userAvatar}
          onAudioCall={handleAudioCall}
          onVideoCall={handleVideoCall}
          onClose={handleClose}
        />
        <Overlay onClick={handleClose} />
      </>
    );
  }

  const isVideoCall = callType === 'video';
  const showPerson = !isVideoCall || (!isVideoEnabled && !hasRemoteVideo);

  return (
    <>
      <div className="audio-call">
        {showPerson ? (
          <Person
            name={displayName}
            avatar={displayAvatar}
            status={displayStatus}
            height="100px"
            width="100px"
          />
        ) : (
          <Video
            localStream={localStream}
            isVideoEnabled={isVideoEnabled}
            muted={true}
          />
        )}
        <div className="call-btns">
          <Button 
            src={'/icons/microphone.svg'} 
            text={isMuted ? 'Включить микрофон' : 'Выключить микрофон'} 
            color={'green'} 
            onClick={toggleMute}
          />
          <Button 
            src={'/icons/mode-portrait.svg'} 
            text={
              callType === 'audio' 
                ? 'Включить камеру' 
                : (isVideoEnabled ? 'Выключить камеру' : 'Включить камеру')
            } 
            color={'blue'} 
            onClick={toggleVideo}
          />
          <Button 
            src={'/icons/exit.svg'} 
            text={'Завершить звонок'} 
            color={'red'} 
            onClick={handleClose}
          />
        </div>
      </div>
      <Overlay onClick={handleClose} />
    </>
  );
}