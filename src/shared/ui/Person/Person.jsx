import './Person.css';
import { useEffect, useState } from 'react';

function useUserAvatarBlob(mxcUrl) {
  const [blobUrl, setBlobUrl] = useState(null);

  useEffect(() => {
    if (!mxcUrl || !mxcUrl.startsWith('mxc://')) {
      setBlobUrl(null);
      return;
    }
    const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
    if (!match) {
      setBlobUrl(null);
      return;
    }
    const [, server, mediaId] = match;
    const avatarUrl = `/api/user/avatar/${server}/${mediaId}`;
    const token = localStorage.getItem('access_token');
    if (!token) return;

    let objectUrl = null;
    let isMounted = true;

    fetch(avatarUrl, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!isMounted) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        console.error('Failed to load user avatar', mxcUrl, err);
        if (isMounted) setBlobUrl(null);
      });

    return () => {
      isMounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mxcUrl]);

  return blobUrl;
}

export default function Person({ name, avatar, status, width, height, direction, marginTop, marginBottom, onClick }) {
  const isMxc = avatar && avatar.startsWith('mxc://');
  const blobAvatar = useUserAvatarBlob(isMxc ? avatar : null);

  let finalAvatar = '/default-avatar.png';

  if (blobAvatar) {
    finalAvatar = blobAvatar;
  } else if (avatar) {
    if (
      avatar.startsWith('/api/download/') ||
      avatar.startsWith('/api/user/avatar/') ||
      avatar.startsWith('/default') ||
      avatar.startsWith('http')
    ) {
      finalAvatar = avatar;
    }
  }

  const imgStyle = {
    width: width ?? '75px',
    height: height ?? '75px',
  };

  const containerStyle = {
    marginTop: marginTop ?? '0px',
    marginBottom: marginBottom ?? '0px',
    flexDirection: direction ?? 'column',
  };

  return (
    <div className="person-container" style={containerStyle} onClick={onClick}>
      <img src={finalAvatar} alt="avatar" className="person-avatar" style={imgStyle} />
      <div className="text-container">
        <div className="person-name">{name}</div>
        <div className="person-status">{status}</div>
      </div>
    </div>
  );
}