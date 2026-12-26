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
      v.volume = 1.0;
      setIsMuted(false);
      if (v.paused) {
        v.play().catch(() => {});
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

    v.muted = false;
    v.volume = 1.0;
    const playPromise = v.play();

    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (!cancelled) setIsMuted(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const errorName = err instanceof Error ? err.name : '';

          if (errorName === 'AbortError') {
            setTimeout(() => {
              if (!cancelled && videoRef.current) {
                videoRef.current.muted = false;
                videoRef.current.volume = 1.0;
                videoRef.current
                  .play()
                  .then(() => setIsMuted(false))
                  .catch(() => {
                    if (videoRef.current) {
                      videoRef.current.muted = true;
                      videoRef.current.play().catch(() => {});
                      setIsMuted(true);
                    }
                  });
              }
            }, 50);
            return;
          }

          v.muted = true;
          v.play().catch(() => {});
          setIsMuted(true);
        });
    }

    const gestureEvents = ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown', 'click'];
    const handleFirstGesture = () => unlockAudio();

    gestureEvents.forEach((evt) => {
      window.addEventListener(evt, handleFirstGesture, { passive: true });
    });

    return () => {
      cancelled = true;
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
          exit={{ opacity: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } }}
          onClick={unlockAudio}
          className="fixed inset-0 z-[10001] bg-[#0d0404] flex flex-col items-center justify-between overflow-hidden select-none px-4 py-6 sm:px-8 sm:py-8"
        >
          {/* Subtle warm crimson & champagne-gold radial vignette */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.14)_0%,transparent_55%),radial-gradient(ellipse_at_bottom,rgba(185,28,28,0.22)_0%,transparent_60%)] pointer-events-none" />

          {/* Clean top header bar (in flex flow so it never overlaps the video on small phones) */}
          <div className="relative z-10 w-full max-w-5xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/images/logo_new.jpg"
                alt="3COVANGOC Logo"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-amber-400/40 shrink-0"
              />
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-white/90">
                3COVANGOC
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-black/30 px-3 py-1 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-200/90">
                Xuân 2027
              </span>
            </div>
          </div>

          {/* Square 1:1 H.264 intro video framed cleanly across all viewports */}
          <div className="relative z-10 my-auto w-full flex items-center justify-center py-4">
            <div className="relative w-[min(92vw,520px)] max-h-[60dvh] md:max-h-[68vh] md:w-auto aspect-square rounded-2xl overflow-hidden border border-amber-400/25 bg-black shadow-[0_24px_80px_rgba(0,0,0,0.75)] transform-gpu">
              <video
                ref={videoRef}
                src="/videos/intro.mp4"
                playsInline
                preload="auto"
                onEnded={finishIntro}
                className="w-full h-full object-contain pointer-events-none transform-gpu"
              />
            </div>
          </div>

          {/* Clean bottom action bar */}
          <div className="relative z-10 w-full max-w-5xl flex items-center justify-between gap-3 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2">
              {isMuted ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    unlockAudio();
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200 transition-colors cursor-pointer backdrop-blur-md"
                >
                  <Volume2 size={14} className="shrink-0" />
                  <span>Bật âm thanh</span>
                </button>
              ) : (
                <span className="hidden sm:inline text-[10px] uppercase tracking-[0.26em] text-white/40">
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
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 hover:border-white/30 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85 hover:text-white transition-colors cursor-pointer backdrop-blur-md"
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
