import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Move,
  RotateCw,
  ScanFace,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const VIEW_WIDTH = 270;
const VIEW_HEIGHT = 360; // 3:4 passport aspect ratio
const EXPORT_WIDTH = 450;
const EXPORT_HEIGHT = 600;
const EXPORT_QUALITY = 0.88;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function getRotatedDimensions(img, rotationDeg) {
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const swapped = normRot === 90 || normRot === 270;
  return {
    rotW: swapped ? img.naturalHeight : img.naturalWidth,
    rotH: swapped ? img.naturalWidth : img.naturalHeight,
    normRot,
  };
}

function getBaseScale(rotW, rotH, targetW, targetH) {
  if (!rotW || !rotH) return 1;
  return Math.max(targetW / rotW, targetH / rotH);
}

function clampCenter(img, rotationDeg, zoom, cx, cy) {
  const { rotW, rotH } = getRotatedDimensions(img, rotationDeg);
  const drawScale = getBaseScale(rotW, rotH, VIEW_WIDTH, VIEW_HEIGHT) * zoom;
  const halfCropW = VIEW_WIDTH / 2 / drawScale;
  const halfCropH = VIEW_HEIGHT / 2 / drawScale;

  const minX = Math.min(rotW / 2, halfCropW);
  const maxX = Math.max(rotW / 2, rotW - halfCropW);
  const minY = Math.min(rotH / 2, halfCropH);
  const maxY = Math.max(rotH / 2, rotH - halfCropH);

  return {
    cx: clamp(cx, minX, maxX),
    cy: clamp(cy, minY, maxY),
  };
}

function getFallbackFraming(img, rotationDeg) {
  const { rotW, rotH } = getRotatedDimensions(img, rotationDeg);
  const zoom = 1;
  // Bias vertically toward upper-third (~36% height) so heads/foreheads stay safely inside frame
  const rawCx = rotW / 2;
  const rawCy = rotH * 0.36;
  const clamped = clampCenter(img, rotationDeg, zoom, rawCx, rawCy);
  return { zoom, cx: clamped.cx, cy: clamped.cy, faceDetected: false };
}

async function detectPrimaryFaceFraming(img, rotationDeg) {
  if (
    typeof window === 'undefined' ||
    typeof window.FaceDetector !== 'function'
  ) {
    return getFallbackFraming(img, rotationDeg);
  }

  try {
    const { rotW, rotH, normRot } = getRotatedDimensions(img, rotationDeg);
    const maxDetectSide = 640;
    const detectScale = Math.min(1, maxDetectSide / Math.max(rotW, rotH));
    const dW = Math.max(1, Math.round(rotW * detectScale));
    const dH = Math.max(1, Math.round(rotH * detectScale));

    const offscreen = document.createElement('canvas');
    offscreen.width = dW;
    offscreen.height = dH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return getFallbackFraming(img, rotationDeg);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dW, dH);
    ctx.save();
    ctx.translate(dW / 2, dH / 2);
    ctx.rotate((normRot * Math.PI) / 180);
    ctx.drawImage(
      img,
      (-img.naturalWidth * detectScale) / 2,
      (-img.naturalHeight * detectScale) / 2,
      img.naturalWidth * detectScale,
      img.naturalHeight * detectScale
    );
    ctx.restore();

    const detector = new window.FaceDetector({
      fastMode: true,
      maxDetectedFaces: 5,
    });
    const faces = await detector.detect(offscreen);
    if (!Array.isArray(faces) || faces.length === 0) {
      return getFallbackFraming(img, rotationDeg);
    }

    // Pick largest detected face bounding box
    const primary = faces.reduce((best, cur) => {
      const bArea =
        (best?.boundingBox?.width || 0) * (best?.boundingBox?.height || 0);
      const cArea =
        (cur?.boundingBox?.width || 0) * (cur?.boundingBox?.height || 0);
      return cArea > bArea ? cur : best;
    }, faces[0]);

    const box = primary?.boundingBox;
    if (!box || box.width <= 0 || box.height <= 0) {
      return getFallbackFraming(img, rotationDeg);
    }

    // Convert bounding box back to full rotated-image coordinates
    const faceX = box.x / detectScale;
    const faceY = box.y / detectScale;
    const faceW = box.width / detectScale;
    const faceH = box.height / detectScale;

    // Target passport framing: face height ~42% of frame, ~20% headroom above top of face
    const baseScale = getBaseScale(rotW, rotH, VIEW_WIDTH, VIEW_HEIGHT);
    const cropHAtZoom1 = VIEW_HEIGHT / baseScale;
    const desiredCropH = faceH / 0.42;
    const targetZoom = clamp(cropHAtZoom1 / desiredCropH, MIN_ZOOM, MAX_ZOOM);

    const actualCropH = cropHAtZoom1 / targetZoom;
    const rawCx = faceX + faceW / 2;
    const rawCy = faceY + 0.3 * actualCropH;
    const clamped = clampCenter(img, rotationDeg, targetZoom, rawCx, rawCy);

    return {
      zoom: Number(targetZoom.toFixed(2)),
      cx: clamped.cx,
      cy: clamped.cy,
      faceDetected: true,
    };
  } catch {
    return getFallbackFraming(img, rotationDeg);
  }
}

function drawCroppedToCanvas(
  canvas,
  img,
  rotationDeg,
  zoom,
  cx,
  cy,
  targetW,
  targetH
) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !img) return;

  const { rotW, rotH, normRot } = getRotatedDimensions(img, rotationDeg);
  const drawScale = getBaseScale(rotW, rotH, targetW, targetH) * zoom;

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Position rotated-image point (cx, cy) at the canvas center (targetW/2, targetH/2)
  ctx.translate(
    targetW / 2 + (rotW / 2 - cx) * drawScale,
    targetH / 2 + (rotH / 2 - cy) * drawScale
  );
  ctx.rotate((normRot * Math.PI) / 180);
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
}

export default function PhotoCropModal({
  isOpen,
  imageSrc, // File or string (data URL / blob URL)
  title = 'Adjust Passport Photo',
  subtitle = '3:4 Passport Ratio • Align face inside the guide',
  onCancel,
  onConfirm, // ({ base64, file }) => void | Promise<void>
}) {
  const previewCanvasRef = useRef(null);
  const imgRef = useRef(null);
  const dragStateRef = useRef(null);

  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ cx: 0, cy: 0 });
  const [autoModeNote, setAutoModeNote] = useState('');

  const renderPreview = useCallback(
    (nextRot = rotation, nextZoom = zoom, nextCenter = center) => {
      const canvas = previewCanvasRef.current;
      const img = imgRef.current;
      if (!canvas || !img) return;
      drawCroppedToCanvas(
        canvas,
        img,
        nextRot,
        nextZoom,
        nextCenter.cx,
        nextCenter.cy,
        VIEW_WIDTH,
        VIEW_HEIGHT
      );
    },
    [rotation, zoom, center]
  );

  // Load File or dataUrl when modal opens
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      imgRef.current = null;
      return;
    }

    let cancelled = false;
    let objectUrlToRevoke = '';

    setIsLoadingImage(true);
    setLoadError('');
    setAutoModeNote('');
    setRotation(0);

    const loadImg = async () => {
      try {
        let resolvedUrl = '';
        if (imageSrc instanceof File || imageSrc instanceof Blob) {
          resolvedUrl = URL.createObjectURL(imageSrc);
          objectUrlToRevoke = resolvedUrl;
        } else {
          resolvedUrl = String(imageSrc);
        }

        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = () =>
            reject(new Error('Could not load selected image for cropping.'));
          img.src = resolvedUrl;
        });

        if (cancelled) return;
        imgRef.current = img;

        const framing = await detectPrimaryFaceFraming(img, 0);
        if (cancelled) return;

        setZoom(framing.zoom);
        setCenter({ cx: framing.cx, cy: framing.cy });
        setAutoModeNote(
          framing.faceDetected
            ? 'Face detected — auto-centered for passport fit'
            : 'Auto-centered (upper-third framing)'
        );
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err?.message || 'Unable to read image. Please try another photo.'
          );
        }
      } finally {
        if (!cancelled) setIsLoadingImage(false);
      }
    };

    loadImg();

    return () => {
      cancelled = true;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [isOpen, imageSrc]);

  // Redraw preview canvas whenever transforms change
  useEffect(() => {
    if (!isOpen || isLoadingImage || !imgRef.current) return;
    renderPreview(rotation, zoom, center);
  }, [isOpen, isLoadingImage, rotation, zoom, center, renderPreview]);

  const handleZoomChange = (nextZoomRaw) => {
    const img = imgRef.current;
    const nextZoom = clamp(Number(nextZoomRaw) || 1, MIN_ZOOM, MAX_ZOOM);
    if (!img) {
      setZoom(nextZoom);
      return;
    }
    const clamped = clampCenter(img, rotation, nextZoom, center.cx, center.cy);
    setZoom(nextZoom);
    setCenter(clamped);
  };

  const handleRotate90 = async () => {
    const img = imgRef.current;
    if (!img) return;
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    const framing = await detectPrimaryFaceFraming(img, nextRot);
    setZoom(framing.zoom);
    setCenter({ cx: framing.cx, cy: framing.cy });
    setAutoModeNote(
      framing.faceDetected
        ? 'Rotated 90° & auto-focused face'
        : 'Rotated 90° & auto-centered'
    );
  };

  const handleResetAutoCenter = async () => {
    const img = imgRef.current;
    if (!img) return;
    setRotation(0);
    const framing = await detectPrimaryFaceFraming(img, 0);
    setZoom(framing.zoom);
    setCenter({ cx: framing.cx, cy: framing.cy });
    setAutoModeNote(
      framing.faceDetected
        ? 'Face detected — auto-centered for passport fit'
        : 'Reset & auto-centered (upper-third framing)'
    );
  };

  // Pointer Drag / Touch Pan
  const handlePointerDown = (e) => {
    if (!imgRef.current || isLoadingImage) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCx: center.cx,
      startCy: center.cy,
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    const img = imgRef.current;
    if (!drag || !img || drag.pointerId !== e.pointerId) return;

    const { rotW, rotH } = getRotatedDimensions(img, rotation);
    const drawScale = getBaseScale(rotW, rotH, VIEW_WIDTH, VIEW_HEIGHT) * zoom;
    const deltaX = (e.clientX - drag.startX) / drawScale;
    const deltaY = (e.clientY - drag.startY) / drawScale;

    // Dragging image right moves the crop center left
    const next = clampCenter(
      img,
      rotation,
      zoom,
      drag.startCx - deltaX,
      drag.startCy - deltaY
    );
    setCenter(next);
  };

  const handlePointerUp = (e) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const handleConfirmCrop = async () => {
    const img = imgRef.current;
    if (!img || isApplying) return;

    setIsApplying(true);
    setLoadError('');

    try {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = EXPORT_WIDTH;
      exportCanvas.height = EXPORT_HEIGHT;

      drawCroppedToCanvas(
        exportCanvas,
        img,
        rotation,
        zoom,
        center.cx,
        center.cy,
        EXPORT_WIDTH,
        EXPORT_HEIGHT
      );

      const base64 = exportCanvas.toDataURL('image/jpeg', EXPORT_QUALITY);
      const blob = await new Promise((resolve) =>
        exportCanvas.toBlob(resolve, 'image/jpeg', EXPORT_QUALITY)
      );
      const file = blob
        ? new File([blob], 'jps_passport_photo.jpg', { type: 'image/jpeg' })
        : null;

      await onConfirm?.({ base64, file });
    } catch (err) {
      setLoadError(err?.message || 'Failed to save cropped passport photo.');
    } finally {
      setIsApplying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-crop-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3
              id="photo-crop-modal-title"
              className="text-sm sm:text-base font-extrabold flex items-center gap-2"
            >
              <ScanFace className="w-4 h-4 text-amber-400" />
              {title}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            disabled={isApplying}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            aria-label="Close photo cropper"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {autoModeNote && !loadError && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-indigo-900">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>{autoModeNote}</span>
            </div>
          )}

          {loadError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-2.5 text-xs sm:text-sm text-red-800 font-medium">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{loadError}</span>
            </div>
          ) : (
            <>
              {/* Interactive 3:4 Passport Frame */}
              <div className="flex flex-col items-center">
                <div
                  className="relative rounded-xl border-2 border-slate-900 bg-slate-100 overflow-hidden shadow-inner select-none touch-none"
                  style={{ width: `${VIEW_WIDTH}px`, height: `${VIEW_HEIGHT}px` }}
                >
                  {isLoadingImage ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-indigo-700">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-xs font-semibold">
                        Preparing passport cropper...
                      </span>
                    </div>
                  ) : (
                    <>
                      <canvas
                        ref={previewCanvasRef}
                        width={VIEW_WIDTH}
                        height={VIEW_HEIGHT}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className="w-full h-full block cursor-grab active:cursor-grabbing"
                      />

                      {/* Subtle Passport Face & Shoulders Silhouette Guide */}
                      <svg
                        viewBox="0 0 270 360"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                        aria-hidden="true"
                      >
                        {/* Corner rule-of-thirds / passport brackets */}
                        <rect
                          x="14"
                          y="14"
                          width="242"
                          height="332"
                          rx="6"
                          fill="none"
                          stroke="rgba(255,255,255,0.45)"
                          strokeWidth="1"
                          strokeDasharray="6 4"
                        />
                        {/* Head oval guide */}
                        <ellipse
                          cx="135"
                          cy="142"
                          rx="54"
                          ry="70"
                          fill="none"
                          stroke="rgba(251, 191, 36, 0.78)"
                          strokeWidth="1.6"
                          strokeDasharray="5 4"
                        />
                        {/* Shoulders arc guide */}
                        <path
                          d="M 42 356 C 48 272, 85 245, 135 245 C 185 245, 222 272, 228 356"
                          fill="none"
                          stroke="rgba(251, 191, 36, 0.65)"
                          strokeWidth="1.4"
                          strokeDasharray="5 4"
                        />
                      </svg>
                    </>
                  )}
                </div>

                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <Move className="w-3.5 h-3.5" />
                  Drag or swipe photo to align face inside the dashed guide
                </div>
              </div>

              {/* Zoom Slider & Quick Actions */}
              <div className="space-y-3 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isLoadingImage || zoom <= MIN_ZOOM}
                    onClick={() => handleZoomChange(zoom - 0.15)}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>

                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step="0.02"
                    value={zoom}
                    disabled={isLoadingImage}
                    onChange={(e) => handleZoomChange(e.target.value)}
                    aria-label="Zoom level"
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />

                  <button
                    type="button"
                    disabled={isLoadingImage || zoom >= MAX_ZOOM}
                    onClick={() => handleZoomChange(zoom + 0.15)}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>

                  <span className="w-11 text-right text-xs font-extrabold text-slate-700">
                    {zoom.toFixed(1)}x
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isLoadingImage}
                    onClick={handleRotate90}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Rotate 90°
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingImage}
                    onClick={handleResetAutoCenter}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    <ScanFace className="w-3.5 h-3.5" />
                    Reset / Auto-Center
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isApplying}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isLoadingImage || Boolean(loadError) || isApplying}
              onClick={handleConfirmCrop}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isApplying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Photo...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Apply Passport Crop
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
