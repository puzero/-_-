import { useRef } from 'react';
import Icon from '../../../../shared/ui/Icon/Icon';

export default function FileUploader({ onSendFiles, multiple = true }) {
  const fileInputRef = useRef(null);

  const handleFileButtonClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = (event) => {
    const files = Array.from(event.target.files);
    if (onSendFiles) onSendFiles(files);
    event.target.value = '';
  };

  return (
    <>
      <Icon
        src={'/icons/free-icon-font-folder-upload-7653237.svg'}
        onClick={handleFileButtonClick}
        style={{ cursor: 'pointer' }}
      />
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={handleFileChange}
        multiple={multiple}
      />
    </>
  );
}