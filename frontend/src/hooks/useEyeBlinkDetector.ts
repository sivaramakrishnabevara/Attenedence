import { useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export type BlinkState =
  | 'loading'
  | 'unavailable'
  | 'no_face'
  | 'ready'
  | 'blinking'
  | 'captured';

interface UseEyeBlinkOptions {
  videoElement: HTMLVideoElement | null;
  enabled: boolean;
  onBlink: () => void;
  cooldownMs?: number;
}

let cachedLandmarker: FaceLandmarker | null = null;
let loadPromise: Promise<FaceLandmarker> | null = null;

async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;
  if (!loadPromise) {
    loadPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      try {
        cachedLandmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: '/mediapipe/face_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          outputFaceBlendshapes: true,
          numFaces: 1,
        });
      } catch {
        cachedLandmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: '/mediapipe/face_landmarker.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          outputFaceBlendshapes: true,
          numFaces: 1,
        });
      }
      return cachedLandmarker;
    })();
  }
  return loadPromise;
}

export function useEyeBlinkDetector({
  videoElement,
  enabled,
  onBlink,
  cooldownMs = 1800,
}: UseEyeBlinkOptions) {
  const [blinkState, setBlinkState] = useState<BlinkState>('loading');
  const onBlinkRef = useRef(onBlink);
  onBlinkRef.current = onBlink;

  useEffect(() => {
    if (!enabled || !videoElement) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastFrameTime = 0;
    let sawOpen = false;
    let sawClosedAt = 0;
    let lastTriggerAt = 0;

    setBlinkState('loading');

    getFaceLandmarker()
      .then((landmarker) => {
        if (cancelled) return;
        setBlinkState('no_face');

        const tick = (now: number) => {
          if (cancelled) return;
          rafId = requestAnimationFrame(tick);

          // Throttle to ~15fps and skip if video not ready
          if (now - lastFrameTime < 66) return;
          if (videoElement.readyState < 2 || videoElement.videoWidth === 0) return;
          lastFrameTime = now;

          if (now - lastTriggerAt < cooldownMs) {
            return;
          }

          try {
            const res = landmarker.detectForVideo(videoElement, now);
            const shapes = res.faceBlendshapes?.[0]?.categories;
            if (!shapes || shapes.length === 0) {
              sawOpen = false;
              sawClosedAt = 0;
              setBlinkState('no_face');
              return;
            }

            const leftBlink = shapes.find((c) => c.categoryName === 'eyeBlinkLeft')?.score ?? 0;
            const rightBlink = shapes.find((c) => c.categoryName === 'eyeBlinkRight')?.score ?? 0;
            const avgBlink = (leftBlink + rightBlink) / 2;

            // Eyes clearly open
            if (avgBlink < 0.28) {
              if (sawOpen && sawClosedAt > 0 && now - sawClosedAt < 1500) {
                sawClosedAt = 0;
                lastTriggerAt = now;
                setBlinkState('captured');
                onBlinkRef.current();
                return;
              }
              sawOpen = true;
              sawClosedAt = 0;
              setBlinkState('ready');
            } else if (sawOpen && avgBlink > 0.44) {
              // Eyes closed during blink
              if (sawClosedAt === 0) {
                sawClosedAt = now;
              }
              setBlinkState('blinking');
            }
          } catch {
            // ignore transient frame errors
          }
        };

        rafId = requestAnimationFrame(tick);
      })
      .catch(() => {
        if (!cancelled) setBlinkState('unavailable');
      });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [videoElement, enabled, cooldownMs]);

  return { blinkState };
}
