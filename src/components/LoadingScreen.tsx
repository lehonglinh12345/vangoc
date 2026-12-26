import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, SkipForward, Sparkles } from 'lucide-react';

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

    // 1. Thử phát ngay lập tức CÓ TIẾNG (100% volume)
    v.muted = false;
    v.volume = 1.0;
    const playPromise = v.play();

    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (!cancelled) {
            setIsMuted(false);
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const errorName = err instanceof Error ? err.name : '';

          // Tránh trường hợp StrictMode React dev ném AbortError
          if (errorName === 'AbortError') {
            setTimeout(() => {
              if (!cancelled && videoRef.current) {
                videoRef.current.muted = false;
                videoRef.current.volume = 1.0;
                videoRef.current.play().then(() => setIsMuted(false)).catch(() => {
                  if (videoRef.current) {
                    videoRef.current.muted = true;
                    videoRef.current.play().catch(() => { });
                    setIsMuted(true);
                  }
                });
              }
            }, 50);
            return;
          }

          // Trên điện thoại (iOS Safari/Android): Trình duyệt cấm phát tiếng nếu chưa chạm màn hình.
          // Cho video chạy hình ngay lập tức để không bao giờ bị đứng/đen màn hình, và bật cờ isMuted
          v.muted = true;
          v.play().catch(() => { });
          setIsMuted(true);
        });
    }

    // 2. Tự động mở tiếng 100% ngay khi người dùng chạm vào bất kỳ đâu trên màn hình
    const gestureEvents = ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown', 'click'];
    const handleFirstGesture = () => {
      unlockAudio();
    };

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
          exit={{ opacity: 0, transition: { duration: 0.65, ease: 'easeOut' } }}
          onClick={unlockAudio}
          className="fixed inset-0 z-[10001] bg-gradient-to-b from-[#330606] via-[#180404] to-[#2a0606] flex flex-col items-center justify-center overflow-hidden select-none px-0 sm:px-4"
        >
          {/* Ambient Tết Red & Gold Radial Glows */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[36rem] h-[22rem] bg-amber-500/20 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[36rem] h-[22rem] bg-red-600/25 rounded-full blur-[100px] pointer-events-none" />

          {/* Subtle floating blossoms on loading screen */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-45">
            <span className="absolute top-[14%] left-[8%] text-2xl sm:text-3xl animate-bounce">🌼</span>
            <span className="absolute top-[18%] right-[10%] text-2xl sm:text-3xl animate-pulse">🌸</span>
            <span className="absolute bottom-[18%] left-[10%] text-2xl sm:text-3xl animate-pulse">🏮</span>
            <span className="absolute bottom-[14%] right-[8%] text-2xl sm:text-3xl animate-bounce">🧧</span>
          </div>

          {/*
            Square 1:1 H.264 Faststart Tết Intro Video (/videos/intro.mp4 - 576x576):
            - Hiển thị trọn vẹn 1:1 không cắt mất đèn lồng phía trên hay mái đình đỏ phía dưới trên cả điện thoại và PC.
            - Trên điện thoại: chiếm trọn bề ngang màn hình, sắc nét và mượt 60fps.
            - Chạy hết video tự động chuyển vào trang chủ.
          */}
          <div className="relative z-10 w-full max-w-[576px] md:w-auto md:h-[min(82vh,640px)] aspect-square overflow-hidden sm:rounded-2xl border-y-2 sm:border-2 border-amber-400/50 bg-[#200606] shadow-[0_0_60px_rgba(245,158,11,0.3)] flex items-center justify-center transform-gpu">
            <video
              ref={videoRef}
              src="/videos/intro.mp4"
              playsInline
              preload="auto"
              onEnded={finishIntro}
              className="w-full h-full object-contain pointer-events-none transform-gpu"
            />
          </div>

          {/* Subtle festive caption on mobile below video */}
          <div className="relative z-10 mt-5 sm:hidden text-center px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-300/90">
              🌸 Chúc Mừng Năm Mới • An Khang Thịnh Vượng 🌼
            </p>
          </div>

          {/* Nút nhắc nhở bật tiếng nổi bật trên điện thoại nếu trình duyệt chưa cấp quyền Autoplay Audio */}
          <AnimatePresence>
            {isMuted && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={(e) => {
                  e.stopPropagation();
                  unlockAudio();
                }}
                className="absolute bottom-20 sm:bottom-24 z-30 px-5 py-2.5 rounded-full bg-gradient-to-r from-red-600 via-amber-500 to-yellow-500 text-white text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.75)] border border-amber-200/50 cursor-pointer animate-bounce"
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>Chạm để bật tiếng Xuân 2027</span>
                <Sparkles className="w-3.5 h-3.5 text-yellow-100 shrink-0" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Top-Left Studio Tết Badge */}
          <div className="absolute top-4 left-4 sm:top-5 sm:left-6 z-20 flex items-center gap-2.5 pointer-events-none bg-red-950/75 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full border border-amber-400/35">
            <img
              src="/images/logo_new.jpg"
              alt="3COVANGOC Logo"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-amber-400/70 shrink-0"
            />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider sm:tracking-widest text-amber-200 flex items-center gap-1.5">
              <span>🧧</span> 3COVANGOC STUDIO • TẾT ĐINH MÙI 2027 <span>🌼🌸</span>
            </span>
          </div>

          {/* Bottom-Right Skip Button Only */}
          <div className="absolute bottom-5 right-4 sm:bottom-6 sm:right-6 z-20 flex items-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                finishIntro();
              }}
              className="px-4 py-2 rounded-full bg-red-950/80 hover:bg-red-600 border border-amber-400/35 hover:border-amber-300 text-amber-100 hover:text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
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
