import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, VideoOff } from 'lucide-react';
import { Button } from '../ui';

interface CameraPreviewProps {
  onCaptureReady?: (captureFn: () => string | null) => void;
  onVideoElementReady?: (video: HTMLVideoElement | null) => void;
  scanning?: boolean;
  overlayGuide?: 'oval' | 'frame';
  autoStart?: boolean;
  onCameraStateChange?: (active: boolean) => void;
  statusBanner?: string | null;
}

export function CameraPreview({
  onCaptureReady,
  onVideoElementReady,
  scanning = false,
  overlayGuide = 'oval',
  autoStart = false,
  onCameraStateChange,
  statusBanner,
}: CameraPreviewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setActive(false);
    onCameraStateChange?.(false);
    onVideoElementReady?.(null);
  }, [onCameraStateChange, onVideoElementReady]);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment' = facingMode) => {
      setError(null);
      stopCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera API is not supported in this browser or requires HTTPS.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: mode,
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setActive(true);
        onCameraStateChange?.(true);
        onVideoElementReady?.(videoRef.current);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
          setError('Camera permission denied. Please allow camera access in your browser settings.');
        } else {
          setError('No camera device found or camera is in use by another application.');
        }
        setActive(false);
        onCameraStateChange?.(false);
      }
    },
    [facingMode, onCameraStateChange, stopCamera]
  );

  const captureImage = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !active || video.videoWidth === 0) return null;

    const canvas = document.createElement('canvas');
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    // Compressed JPEG base64 data URL
    return canvas.toDataURL('image/jpeg', 0.85);
  }, [active]);

  useEffect(() => {
    onCaptureReady?.(captureImage);
  }, [captureImage, onCaptureReady]);

  useEffect(() => {
    if (autoStart) {
      startCamera(facingMode);
    }
    return () => {
      stopCamera();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwitchCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (active) {
      startCamera(next);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 aspect-[4/3] w-full flex items-center justify-center border border-slate-800">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''} ${
            active ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Positioning Overlay */}
        {active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {overlayGuide === 'oval' ? (
              <div
                className={`h-60 w-44 rounded-full border-2 border-dashed transition-colors ${
                  scanning ? 'border-[#059669] animate-pulse' : 'border-white/75'
                }`}
              />
            ) : (
              <div
                className={`h-56 w-56 rounded-2xl border-2 border-dashed ${
                  scanning ? 'border-[#059669] animate-pulse' : 'border-white/75'
                }`}
              />
            )}
          </div>
        )}

        {/* Scanning Bar Animation (visual feedback only during API request) */}
        {active && scanning && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[#059669] shadow-[0_0_16px_#059669] animate-bounce" />
        )}

        {/* Live Eye-Blink / Status Pill */}
        {active && statusBanner && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/75 text-white text-xs font-medium backdrop-blur-sm whitespace-nowrap">
            {statusBanner}
          </div>
        )}

        {!active && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-slate-300">
            <VideoOff className="h-10 w-10 text-slate-500 mb-3" />
            <p className="text-sm font-medium">
              {error ? error : 'Camera preview is off'}
            </p>
            {!error && (
              <p className="text-xs text-slate-400 mt-1">
                Click "Start Camera" to begin live capture.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!active ? (
          <Button type="button" onClick={() => startCamera(facingMode)}>
            <Camera className="h-4 w-4" />
            Start Camera
          </Button>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={handleSwitchCamera}>
              <RefreshCw className="h-4 w-4" />
              Switch Camera
            </Button>
            <Button type="button" variant="ghost" onClick={stopCamera}>
              Stop Camera
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
