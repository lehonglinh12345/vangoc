import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, SkipForward } from 'lucide-react';

declare global {
  interface Window {
    __introFinished?: boolean;
  }
}

export default function LoadingScreen() {
  const [isVisible, setIsVisible] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const finishIntro = useCallback(() => {
    window.__introFinished = true;
    window.dispatchEvent(new Event('intro-finished'));
    setIsVisible(false);
  }, []);

  const unlockAudio = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.muted = false;
      v.defaultMuted = false;
      v.volume = 1.0;
      setIsMuted(false);
      if (v.paused) {
        v.play().catch(() => { });
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const v = videoRef.current;
    if (!v) return;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const tryPlayUnmuted = () => {
      if (cancelled || !videoRef.current) return;
      const vid = videoRef.current;
      vid.defaultMuted = false;
      vid.muted = false;
      vid.volume = 1.0;

      const playPromise = vid.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (!cancelled) {
              setIsMuted(vid.muted);
            }
          })
          .catch((err: unknown) => {
            if (cancelled || !videoRef.current) return;
            const errorName = err instanceof Error ? err.name : '';

            // Retry unmuted on StrictMode abort without muting
            if (errorName === 'AbortError') {
              retryTimer = setTimeout(tryPlayUnmuted, 50);
              return;
            }

            // Browser strictly blocks unmuted autoplay before first user gesture:
            // start video immediately so screen is never black/stuck, and unmute on first touch/click
            videoRef.current.muted = true;
            setIsMuted(true);
            videoRef.current.play().catch(() => {});
          });
      }
    };

    tryPlayUnmuted();

    const gestureEvents = ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown', 'click'];
    const handleFirstGesture = () => {
      const vid = videoRef.current;
      if (!vid) return;
      if (vid.muted || vid.paused) {
        unlockAudio();
      }
    };

    gestureEvents.forEach((evt) => {
      window.addEventListener(evt, handleFirstGesture, { passive: true });
    });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      gestureEvents.forEach((evt) => {
        window.removeEventListener(evt, handleFirstGesture);
      });
    };
  }, [isVisible, unlockAudio]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          id="loading-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
          onClick={unlockAudio}
          className="fixed inset-0 z-[10001] bg-black overflow-hidden select-none"
        >
          {/* Fullscreen video on both desktop and mobile (35% Y anchor keeps face & lanterns framed in 16:9) */}
          <video
            ref={videoRef}
            src="/videos/intro.mp4"
            playsInline
            preload="auto"
            onEnded={finishIntro}
            onVolumeChange={(e) => setIsMuted(e.currentTarget.muted)}
            className="absolute inset-0 w-full h-full object-cover object-[50%_35%] pointer-events-none transform-gpu"
          />

          {/* Subtle top & bottom gradient scrims for crisp UI contrast */}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/65 via-black/25 to-transparent pointer-events-none z-10" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none z-10" />

          {/* Clean top header bar */}
          <div className="absolute inset-x-0 top-0 z-20 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6 flex items-center justify-between gap-3 pointer-events-none">
            <div className="flex items-center gap-2.5">
              <img
                src="/images/logo_new.jpg"
                alt="3COVANGOC Logo"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-amber-400/50 shrink-0"
              />
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-white/95 drop-shadow">
                3COVANGOC
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-black/35 px-3 py-1 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-200/95">
                Xuân 2027
              </span>
            </div>
          </div>

          {/* Clean bottom action bar */}
          <div className="absolute inset-x-0 bottom-0 z-20 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-7 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {isMuted ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    unlockAudio();
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-black/45 hover:bg-black/65 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 transition-colors cursor-pointer backdrop-blur-md"
                >
                  <Volume2 size={14} className="shrink-0" />
                  <span>Bật âm thanh</span>
                </button>
              ) : (
                <span className="hidden sm:inline text-[10px] uppercase tracking-[0.26em] text-white/60 drop-shadow">
                  Chúc mừng năm mới · An khang thịnh vượng
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                finishIntro();
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 hover:bg-black/65 hover:border-white/45 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/95 transition-colors cursor-pointer backdrop-blur-md"
            >
              <span>Bỏ qua</span>
              <SkipForward size={13} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
