import { useEffect, useState } from 'react';
import { Loader2, User } from 'lucide-react';
import { getPhotoBase64 } from '../utils/api';

/**
 * Displays a member photo from either a local base64 string or a Drive Photo_URL,
 * falling back to the getPhotoBase64 backend endpoint if direct image loading fails.
 */
export default function DrivePhoto({
  photoUrl,
  previewBase64,
  alt = 'Member photo',
  className = 'w-full h-full object-cover object-[50%_18%]',
  emptyLabel = 'No Photo',
}) {
  const [fallbackBase64, setFallbackBase64] = useState('');
  const [isLoadingFallback, setIsLoadingFallback] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    setFallbackBase64('');
    setIsLoadingFallback(false);
    setHasFailed(false);
  }, [photoUrl, previewBase64]);

  const activeSrc = previewBase64 || fallbackBase64 || photoUrl;

  const handleImgError = async () => {
    if (previewBase64 || fallbackBase64 || !photoUrl || isLoadingFallback) {
      setHasFailed(true);
      return;
    }

    setIsLoadingFallback(true);
    try {
      const base64 = await getPhotoBase64(photoUrl);
      if (base64) {
        setFallbackBase64(base64);
      } else {
        setHasFailed(true);
      }
    } catch {
      setHasFailed(true);
    } finally {
      setIsLoadingFallback(false);
    }
  };

  if (isLoadingFallback) {
    return (
      <div className="flex flex-col items-center justify-center text-indigo-600 gap-1 p-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-[10px] font-medium">Loading...</span>
      </div>
    );
  }

  if (!activeSrc || hasFailed) {
    return (
      <div className="flex flex-col items-center justify-center text-slate-400 px-2 text-center">
        <User className="w-8 h-8 mb-1" />
        <span className="text-[11px]">{emptyLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      onError={handleImgError}
      className={className}
    />
  );
}
