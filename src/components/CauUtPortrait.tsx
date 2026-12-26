import { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';

type WaveFrame = 'a' | 'c' | 'b';

interface CauUtPortraitProps {
  className?: string;
}

const FRAME_SRCS: Record<WaveFrame, { open: string; blink: string }> = {
  a: {
    open: '/images/mascot-wave-a.jpg',
    blink: '/images/mascot-wave-a-blink.jpg',
  },
  c: {
    open: '/images/mascot-cau-ut-smile-wave.jpg',
    blink: '/images/mascot-cau-ut-smile-blink.jpg',
  },
  b: {
    open: '/images/mascot-wave-b.jpg',
    blink: '/images/mascot-wave-b-blink.jpg',
  },
};

const WAVE_SEQUENCE: WaveFrame[] = ['c', 'a', 'c', 'b', 'c', 'a', 'c', 'b', 'c'];

/**
 * Genuine 3D stop-motion clay animation of Cậu Út inside "01 · Hoạt Hình 3D":
 * - Plays real Nano Banana 3D keyframes (entire forearm, wristwatch, palm & shadows shift in 3D)
 * - Keeps his friendly smile continuously
 * - Natural random blinking (including cute occasional double-blinks)
 * - Zero fake 2D cutout hinges
 */
export default function CauUtPortrait({ className = '' }: CauUtPortraitProps) {
  const [frame, setFrame] = useState<WaveFrame>('c');
  const [isBlinking, setIsBlinking] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const wavingRef = useRef(false);

  const schedule = (fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timersRef.current.push(t);
  };

  const playWaveCycle = () => {
    if (wavingRef.current) return;
    wavingRef.current = true;

    WAVE_SEQUENCE.forEach((f, idx) => {
      schedule(() => setFrame(f), idx * 170);
    });

    schedule(() => {
      wavingRef.current = false;
    }, WAVE_SEQUENCE.length * 170 + 100);
  };

  useEffect(() => {
    // Immediate greeting wave right when shown
    schedule(playWaveCycle, 250);

    // Repeat friendly stop-motion wave every ~4.6s
    const waveInterval = setInterval(playWaveCycle, 4600);

    // Natural smiling blink loop (occasional double-blink)
    const scheduleBlink = () => {
      const wait = 2100 + Math.random() * 2100;
      schedule(() => {
        setIsBlinking(true);
        const isDouble = Math.random() < 0.28;
        schedule(() => {
          setIsBlinking(false);
          if (isDouble) {
            schedule(() => {
              setIsBlinking(true);
              schedule(() => {
                setIsBlinking(false);
                scheduleBlink();
              }, 135);
            }, 130);
          } else {
            scheduleBlink();
          }
        }, 145);
      }, wait);
    };
    scheduleBlink();

    return () => {
      clearInterval(waveInterval);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  return (
    <div
      onMouseEnter={playWaveCycle}
      onClick={playWaveCycle}
      className={`relative w-full h-full overflow-hidden bg-[#1e2315] select-none cursor-pointer ${className}`}
      title="Cậu Út — rê chuột hoặc bấm để vẫy chào nè!"
    >
      <motion.div
        animate={{
          scale: [1.0, 1.015, 1.0],
          y: [0, -2, 0],
        }}
        transition={{ duration: 4.0, repeat: Infinity, ease: 'easeInOut' }}
        className="relative w-full h-full will-change-transform"
      >
        {(['a', 'c', 'b'] as WaveFrame[]).map((key) => (
          <div key={key} className="absolute inset-0">
            <img
              src={FRAME_SRCS[key].open}
              alt="Cậu Út mỉm cười vẫy tay"
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover object-center ${
                frame === key && !isBlinking ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <img
              src={FRAME_SRCS[key].blink}
              alt="Cậu Út chớp mắt vẫy tay"
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover object-center ${
                frame === key && isBlinking ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>
        ))}
      </motion.div>
    </div>
  );
}
