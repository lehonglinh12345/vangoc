import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, VolumeX, X } from 'lucide-react';

// Subtle Web Audio API pentatonic chime synthesizer (no external audio files)
const playSpringChime = (type: 'melody' | 'soft') => {
  try {
    const AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'melody') {
      const notes = [
        { freq: 523.25, time: 0.0, dur: 0.22 },
        { freq: 659.25, time: 0.18, dur: 0.24 },
        { freq: 783.99, time: 0.36, dur: 0.28 },
        { freq: 1046.5, time: 0.58, dur: 0.65 },
      ];
      notes.forEach(({ freq, time, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + time);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + time);
        gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + time + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + time);
        osc.stop(ctx.currentTime + time + dur + 0.05);
      });
    } else {
      [783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.06, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + idx * 0.08 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.5);
      });
    }
  } catch {
    // Ignore audio context errors if browser blocks audio
  }
};

const SPRING_BLESSINGS = [
  'Kính chúc năm mới Đinh Mùi 2027 an khang thịnh vượng, vạn sự hanh thông.',
  'Chúc bạn một mùa xuân bình an, rực rỡ và tràn đầy cảm hứng sáng tạo.',
  'Xuân sang phúc lộc đủ đầy — mọi dự định trong năm mới đều thành tựu viên mãn.',
  'Cảm ơn bạn đã đồng hành cùng 3COVANGOC Studio. Chúc năm mới thật nhiều niềm vui.',
  'Tấn tài tấn lộc, sức khỏe dồi dào — khai xuân 2027 thuận buồm xuôi gió.',
];

interface SparkParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  rotation: number;
}

// Delicate CSS-rendered petals (zero emojis, GPU-only motion)
const PETALS = [
  { left: '7%', size: 9, duration: 16, delay: 0, color: 'rgba(251, 191, 36, 0.42)', tilt: 28 },
  { left: '19%', size: 7, duration: 20, delay: 4, color: 'rgba(244, 166, 180, 0.38)', tilt: -35 },
  { left: '33%', size: 8, duration: 18, delay: 8, color: 'rgba(253, 224, 71, 0.32)', tilt: 18 },
  { left: '48%', size: 6, duration: 22, delay: 2, color: 'rgba(244, 166, 180, 0.3)', tilt: -22 },
  { left: '63%', size: 8, duration: 17, delay: 6, color: 'rgba(251, 191, 36, 0.36)', tilt: 32 },
  { left: '76%', size: 7, duration: 21, delay: 10, color: 'rgba(244, 166, 180, 0.34)', tilt: -26 },
  { left: '89%', size: 9, duration: 19, delay: 3, color: 'rgba(251, 191, 36, 0.34)', tilt: 20 },
];

export default function HalloweenDecor() {
  const [lanternHovered, setLanternHovered] = useState(false);
  const [sparks, setSparks] = useState<SparkParticle[]>([]);
  const [currentBlessing, setCurrentBlessing] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const openBlessing = () => {
    if (soundEnabled) playSpringChime('melody');

    const next = SPRING_BLESSINGS[Math.floor(Math.random() * SPRING_BLESSINGS.length)];
    setCurrentBlessing(next);

    const colors = ['#fbbf24', '#f59e0b', '#dc2626', '#fde68a', '#f4a6b4'];
    const burst: SparkParticle[] = Array.from({ length: 14 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
      const dist = 48 + Math.random() * 68;
      return {
        id: Date.now() + i,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 20,
        color: colors[i % colors.length],
        size: 4 + (i % 3) * 2,
        rotation: Math.random() * 180,
      };
    });

    setSparks(burst);
    setTimeout(() => setSparks([]), 1200);
  };

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════════
          1. MINIMAL BOTANICAL LINE-ART CORNERS (desktop/tablet only for clean mobile)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:block fixed top-0 left-0 z-30 pointer-events-none select-none opacity-65">
        <svg className="w-36 h-36 lg:w-44 lg:h-44" viewBox="0 0 160 160" fill="none">
          <path
            d="M0 18C38 22 68 18 106 32M18 0C24 34 32 62 28 96"
            stroke="url(#tetGoldLineL)"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <circle cx="52" cy="21" r="2.2" fill="#f59e0b" fillOpacity="0.6" />
          <circle cx="80" cy="25" r="1.6" fill="#f4a6b4" fillOpacity="0.65" />
          <circle cx="24" cy="52" r="2" fill="#f59e0b" fillOpacity="0.55" />
          <circle cx="28" cy="78" r="1.4" fill="#fde68a" fillOpacity="0.5" />
          <defs>
            <linearGradient id="tetGoldLineL" x1="0" y1="0" x2="110" y2="100" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f59e0b" stopOpacity="0.65" />
              <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="hidden md:block fixed top-0 right-0 z-30 pointer-events-none select-none opacity-65">
        <svg className="w-36 h-36 lg:w-44 lg:h-44 -scale-x-100" viewBox="0 0 160 160" fill="none">
          <path
            d="M0 18C38 22 68 18 106 32M18 0C24 34 32 62 28 96"
            stroke="url(#tetGoldLineR)"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <circle cx="52" cy="21" r="2.2" fill="#f4a6b4" fillOpacity="0.6" />
          <circle cx="80" cy="25" r="1.6" fill="#f59e0b" fillOpacity="0.6" />
          <circle cx="24" cy="52" r="2" fill="#f4a6b4" fillOpacity="0.55" />
          <defs>
            <linearGradient id="tetGoldLineR" x1="0" y1="0" x2="110" y2="100" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f4a6b4" stopOpacity="0.55" />
              <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. SINGLE REFINED HANGING SILK LANTERN (SVG, large screens only)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div
        className="hidden lg:block fixed top-[74px] right-8 z-30 select-none cursor-pointer"
        onMouseEnter={() => {
          setLanternHovered(true);
          if (soundEnabled) playSpringChime('soft');
        }}
        onMouseLeave={() => setLanternHovered(false)}
        onClick={openBlessing}
        aria-label="Đèn lồng Xuân Đinh Mùi 2027"
      >
        <motion.div
          className="flex flex-col items-center origin-top"
          animate={{ rotate: lanternHovered ? [0, -7, 7, -4, 0] : [0, -2.5, 2.5, 0] }}
          transition={{
            repeat: Infinity,
            duration: lanternHovered ? 1.2 : 5.5,
            ease: 'easeInOut',
          }}
        >
          {/* Thin gold silk string */}
          <div className="w-px h-7 bg-gradient-to-b from-amber-400/20 via-amber-400/60 to-amber-300" />
          {/* Minimalist red-gold lantern vector */}
          <svg width="26" height="44" viewBox="0 0 26 44" fill="none" className="drop-shadow-[0_6px_14px_rgba(220,38,38,0.4)]">
            <rect x="9" y="1" width="8" height="3" rx="1" fill="#f59e0b" />
            <ellipse cx="13" cy="15" rx="11" ry="12" fill="url(#lanternBody)" stroke="#fbbf24" strokeWidth="0.7" />
            <path d="M13 3C9 9 9 21 13 27M13 3C17 9 17 21 13 27" stroke="#fbbf24" strokeWidth="0.5" strokeOpacity="0.45" />
            <rect x="9" y="26" width="8" height="2.8" rx="1" fill="#f59e0b" />
            <line x1="13" y1="29" x2="13" y2="41" stroke="#f59e0b" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="13" cy="42" r="1.4" fill="#dc2626" />
            <defs>
              <radialGradient id="lanternBody" cx="0.4" cy="0.35" r="0.75">
                <stop stopColor="#ef4444" />
                <stop offset="0.7" stopColor="#b91c1c" />
                <stop offset="1" stopColor="#7f1d1d" />
              </radialGradient>
            </defs>
          </svg>
        </motion.div>

        <AnimatePresence>
          {lanternHovered && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="absolute top-12 right-8 whitespace-nowrap rounded-full bg-[#140707]/90 backdrop-blur-md border border-amber-400/30 px-3 py-1 text-[10px] tracking-[0.18em] uppercase text-amber-200/90 pointer-events-none shadow-lg"
            >
              Chúc mừng năm mới 2027
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. SOFT DRIFTING BLOSSOM PETALS (CSS teardrops, GPU-only, z-10)
             Always stays strictly behind ProjectDetail video player (z-30)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden select-none">
        <style>{`
          @keyframes tet-petal-drift {
            0% {
              transform: translate3d(0, -10vh, 0) rotate(0deg);
              opacity: 0;
            }
            10% {
              opacity: 1;
            }
            50% {
              transform: translate3d(22px, 50vh, 0) rotate(140deg);
            }
            90% {
              opacity: 0.9;
            }
            100% {
              transform: translate3d(-18px, 108vh, 0) rotate(290deg);
              opacity: 0;
            }
          }
          .tet-petal {
            position: absolute;
            top: -8vh;
            border-radius: 65% 35% 65% 35% / 60% 40% 60% 40%;
            will-change: transform;
            animation: tet-petal-drift linear infinite;
          }
        `}</style>
        {PETALS.map((petal, idx) => (
          <div
            key={`tet-petal-${idx}`}
            className="tet-petal"
            style={{
              left: petal.left,
              width: `${petal.size}px`,
              height: `${petal.size * 1.25}px`,
              background: petal.color,
              animationDuration: `${petal.duration}s`,
              animationDelay: `-${petal.delay}s`,
              boxShadow: `0 0 8px ${petal.color}`,
            }}
          />
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. SUBTLE EDITORIAL LỘC XUÂN CAPSULE (bottom-left)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-40 flex flex-col items-start gap-2.5">
        <AnimatePresence>
          {currentBlessing && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="w-[min(86vw,300px)] rounded-2xl bg-[#140707]/95 backdrop-blur-xl border border-amber-400/25 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-amber-300/90">
                    Xuân Đinh Mùi 2027
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentBlessing(null)}
                  className="text-white/40 hover:text-white transition-colors cursor-pointer -mt-0.5"
                  aria-label="Đóng lời chúc"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-[13px] font-serif italic text-amber-50/90 leading-relaxed">
                “{currentBlessing}”
              </p>
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-[0.22em] text-white/40">
                  3COVANGOC Studio
                </span>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((prev) => !prev)}
                  className="text-white/45 hover:text-amber-300 transition-colors cursor-pointer flex items-center gap-1 text-[10px]"
                  title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                >
                  {soundEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact luxury trigger button */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={openBlessing}
          aria-label="Mở lời chúc Xuân 2027"
          title="Lời chúc Xuân Đinh Mùi 2027"
          className="group relative h-10 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-[#140707]/85 hover:bg-[#1f0a0a]/95 backdrop-blur-md border border-amber-400/25 hover:border-amber-400/55 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center gap-2 transition-colors cursor-pointer"
        >
          {/* Minimal red envelope vector icon */}
          <svg width="16" height="20" viewBox="0 0 16 20" fill="none" className="shrink-0">
            <rect x="1" y="1" width="14" height="18" rx="2.5" fill="#dc2626" stroke="#fbbf24" strokeWidth="1" />
            <path d="M1 5.5L8 9.5L15 5.5" stroke="#fde68a" strokeWidth="0.9" strokeLinecap="round" />
            <circle cx="8" cy="10" r="2" fill="#fbbf24" />
          </svg>
          <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-100/90 group-hover:text-amber-200 transition-colors">
            Xuân 2027
          </span>
        </motion.button>

        {/* Subtle geometric gold & crimson sparks */}
        {sparks.map((s) => (
          <motion.span
            key={s.id}
            initial={{ opacity: 0.95, scale: 0.4, x: 0, y: 0 }}
            animate={{ opacity: 0, scale: 1, x: s.x, y: s.y, rotate: s.rotation }}
            transition={{ duration: 0.95, ease: 'easeOut' }}
            style={{
              width: s.size,
              height: s.size,
              backgroundColor: s.color,
            }}
            className="fixed bottom-9 left-9 pointer-events-none z-50 rounded-[1px] block"
          />
        ))}
      </div>
    </>
  );
}
