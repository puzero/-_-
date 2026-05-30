import { useEffect, useState, useRef } from 'react';

export function useMediaBlob(mediaUrl) {
  const [blobUrl, setBlobUrl] = useState(null);
  const prevUrlRef = useRef(null);

  useEffect(() => {
    if (!mediaUrl) {
      setBlobUrl(null);
      return;
    }

    const token = localStorage.getItem('access_token');
    if (!token) {
      console.warn('No access token, cannot load media:', mediaUrl);
      return;
    }

    let objectUrl = null;
    let isMounted = true;

    fetch(mediaUrl, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!isMounted) return;
        if (prevUrlRef.current) {
          URL.revokeObjectURL(prevUrlRef.current);
        }
        objectUrl = URL.createObjectURL(blob);
        prevUrlRef.current = objectUrl;
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        console.error('Failed to load media', mediaUrl, err);
        if (isMounted) setBlobUrl(null);
      });

    return () => {
      isMounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mediaUrl]);

  return blobUrl;
}