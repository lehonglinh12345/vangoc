import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';

// Web Audio API Vietnamese Spring / Tết pentatonic chime synthesizer (no external audio files needed)
const playTetSound = (type: 'spring' | 'chime') => {
  try {
    const AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'spring') {
      // Joyful pentatonic "Chúc Mừng Năm Mới" / đàn tranh inspired motif
      const melody = [
        { freq: 523.25, time: 0.0, dur: 0.16 }, // C5
        { freq: 587.33, time: 0.16, dur: 0.16 }, // D5
        { freq: 659.25, time: 0.32, dur: 0.24 }, // E5
        { freq: 783.99, time: 0.56, dur: 0.24 }, // G5
        { freq: 880.0, time: 0.8, dur: 0.2 }, // A5
        { freq: 783.99, time: 1.0, dur: 0.2 }, // G5
        { freq: 1046.5, time: 1.22, dur: 0.45 }, // C6
        { freq: 880.0, time: 1.7, dur: 0.18 }, // A5
        { freq: 783.99, time: 1.9, dur: 0.2 }, // G5
        { freq: 659.25, time: 2.12, dur: 0.2 }, // E5
        { freq: 587.33, time: 2.34, dur: 0.22 }, // D5
        { freq: 523.25, time: 2.58, dur: 0.55 }, // C5
      ];

      melody.forEach(({ freq, time, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + time);

        gain.gain.setValueAtTime(0.14, ctx.currentTime + time);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + time + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + time);
        osc.stop(ctx.currentTime + time + dur + 0.05);
      });
    } else if (type === 'chime') {
      // Soft golden lantern bell chime
      const harmonics = [783.99, 1046.5, 1318.51, 1567.98];
      harmonics.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.06);

        gain.gain.setValueAtTime(0.11, ctx.currentTime + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.06 + 0.5);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.06);
        osc.stop(ctx.currentTime + idx * 0.06 + 0.55);
      });
    }
  } catch {
    // Ignore audio context errors if browser blocks audio
  }
};

// Tết Đinh Mùi 2027 greetings from 3COVANGOC Studio
const TET_GREETINGS = [
  '🧧 Chúc Mừng Năm Mới 2027 từ 3COVANGOC STUDIO! An Khang Thịnh Vượng!',
  '🌸 Xuân Đinh Mùi Vạn Sự Như Ý — Render phát ăn ngay, không bao giờ lỗi!',
  '🌼 Phát Tài Phát Lộc! Chúc bạn năm mới bùng nổ ý tưởng 3D sáng tạo!',
  '🏮 Cung Chúc Tân Xuân! Chúc đại gia đình khán giả sức khỏe & bình an!',
  '🎆 Happy Lunar New Year 2027! Cùng 3COVANGOC khai xuân rực rỡ!',
];

interface TetParticle {
  id: number;
  x: number;
  y: number;
  emoji: string;
  rotation: number;
  scale: number;
}

const SPRING_PETALS = [
  { left: '5%', size: 'text-sm sm:text-base', duration: 14, delay: 0, char: '🌸' },
  { left: '15%', size: 'text-xs sm:text-sm', duration: 17, delay: 3, char: '🌼' },
  { left: '27%', size: 'text-sm sm:text-base', duration: 15, delay: 6, char: '🌸' },
  { left: '40%', size: 'text-xs sm:text-sm', duration: 19, delay: 1.5, char: '✨' },
  { left: '54%', size: 'text-sm sm:text-base', duration: 16, delay: 5, char: '🌼' },
  { left: '67%', size: 'text-xs sm:text-sm', duration: 18, delay: 8.5, char: '🌸' },
  { left: '79%', size: 'text-sm sm:text-base', duration: 15, delay: 2, char: '🌼' },
  { left: '91%', size: 'text-xs sm:text-sm', duration: 20, delay: 6.5, char: '🌸' },
];

export default function HalloweenDecor() {
  const [lanternHovered, setLanternHovered] = useState(false);
  const [lanternPulled, setLanternPulled] = useState(false);
  const [particles, setParticles] = useState<TetParticle[]>([]);
  const [currentGreeting, setCurrentGreeting] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Trigger Lucky Red Envelope (Lì xì / Hái lộc) burst effect
  const triggerLuckyLixi = () => {
    if (soundEnabled) {
      playTetSound('spring');
    }

    const randomGreet = TET_GREETINGS[Math.floor(Math.random() * TET_GREETINGS.length)];
    setCurrentGreeting(randomGreet);

    const emojis = ['🧧', '🌸', '🌼', '🏮', '🎆', '🎇', '🍊', '✨', '🎊', '💰'];
    const newParticles: TetParticle[] = [];

    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5);
      const distance = 80 + Math.random() * 125;
      newParticles.push({
        id: Date.now() + i,
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 35,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        rotation: Math.random() * 360,
        scale: 0.8 + Math.random() * 0.8,
      });
    }

    setParticles(newParticles);
    setTimeout(() => {
      setParticles([]);
    }, 1800);
  };

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════════
          1. TOP-LEFT HOA MAI VÀNG BRANCH & DANGLING RED LANTERN (ĐÈN LỒNG ĐỎ)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed top-0 left-0 z-40 pointer-events-none select-none">
        {/* Apricot Blossom (Hoa Mai Vàng) Branch SVG */}
        <svg
          className="w-32 h-32 sm:w-44 sm:h-44 drop-shadow-[0_0_10px_rgba(245,158,11,0.35)]"
          viewBox="0 0 110 110"
          fill="none"
        >
          {/* Main branch */}
          <path
            d="M0,0 Q28,14 55,10 Q78,8 98,16 M18,8 Q26,28 40,42 M8,24 Q14,48 22,72"
            stroke="rgba(120, 53, 15, 0.75)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Golden apricot blossoms */}
          <g fill="#facc15" className="opacity-90">
            <circle cx="28" cy="12" r="4" />
            <circle cx="54" cy="10" r="4.2" />
            <circle cx="80" cy="11" r="3.6" />
            <circle cx="96" cy="16" r="3" />
            <circle cx="38" cy="40" r="3.8" />
            <circle cx="18" cy="54" r="3.6" />
          </g>
          {/* Blossom red/amber centers */}
          <g fill="#dc2626">
            <circle cx="28" cy="12" r="1.4" />
            <circle cx="54" cy="10" r="1.5" />
            <circle cx="80" cy="11" r="1.2" />
            <circle cx="38" cy="40" r="1.3" />
            <circle cx="18" cy="54" r="1.2" />
          </g>
          {/* Glowing gold buds */}
          <circle cx="67" cy="16" r="2" fill="#fef08a" className="animate-pulse" />
          <circle cx="29" cy="28" r="2" fill="#ef4444" className="animate-ping" />
          <circle cx="12" cy="36" r="1.8" fill="#fbbf24" className="animate-pulse" />
        </svg>

        {/* Interactive Dangling Red Lantern */}
        <div
          className="absolute top-0 left-16 sm:left-24 pointer-events-auto cursor-pointer"
          onMouseEnter={() => {
            setLanternHovered(true);
            if (soundEnabled) playTetSound('chime');
          }}
          onMouseLeave={() => setLanternHovered(false)}
          onClick={() => {
            setLanternPulled(!lanternPulled);
            if (soundEnabled) playTetSound('spring');
          }}
          title="Nhấp vào đèn lồng đỏ để nghe nhạc chúc Xuân 2027!"
        >
          {/* Golden hanging cord */}
          <motion.div
            className="w-[2px] bg-gradient-to-b from-amber-400 via-red-500 to-amber-300 mx-auto shadow-[0_0_6px_rgba(251,191,36,0.7)]"
            animate={{ height: lanternPulled ? 110 : lanternHovered ? 62 : 40 }}
            transition={{ type: 'spring', damping: 8, stiffness: 120 }}
          />

          {/* Lantern body */}
          <motion.div
            className="relative -mt-1 flex flex-col items-center group"
            animate={{
              rotate: lanternHovered ? [0, -16, 16, -10, 10, 0] : [0, -5, 5, 0],
              y: lanternHovered ? [0, 3, 0] : 0,
            }}
            transition={{
              rotate: { repeat: Infinity, duration: lanternHovered ? 0.7 : 3.4, ease: 'easeInOut' },
            }}
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-red-600 via-red-700 to-amber-600 border border-amber-300/80 shadow-[0_0_16px_rgba(220,38,38,0.8)] flex items-center justify-center relative">
              <span className="text-base select-none">🏮</span>
              {/* Golden sparkle */}
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-yellow-300 rounded-full animate-ping" />
            </div>
            {/* Tassel tail */}
            <div className="w-[2px] h-3.5 bg-gradient-to-b from-amber-400 to-red-600 rounded-full" />

            {/* Speech bubble */}
            <AnimatePresence>
              {lanternHovered && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.5, y: -5 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  className="absolute top-12 left-1/2 -translate-x-1/2 whitespace-nowrap bg-red-950/95 backdrop-blur-md border border-amber-400/70 text-amber-200 text-[10px] font-bold px-3 py-1 rounded-full shadow-lg pointer-events-none"
                >
                  🧧 Chúc Mừng Năm Mới 2027! 🌸
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. TOP-RIGHT HOA ĐÀO HỒNG BRANCH & GOLDEN SPARKLES
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed top-0 right-0 z-40 pointer-events-none select-none">
        <svg
          className="w-28 h-28 sm:w-40 sm:h-40 drop-shadow-[0_0_10px_rgba(244,114,182,0.3)] transform -scale-x-100"
          viewBox="0 0 110 110"
          fill="none"
        >
          <path
            d="M0,0 Q30,16 62,10 Q82,6 100,18 M20,10 Q32,32 48,44 M10,26 Q18,48 26,68"
            stroke="rgba(120, 53, 15, 0.72)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Pink peach blossoms */}
          <g fill="#f472b6" className="opacity-90">
            <circle cx="30" cy="14" r="4" />
            <circle cx="60" cy="10" r="4.2" />
            <circle cx="86" cy="12" r="3.4" />
            <circle cx="44" cy="40" r="3.8" />
            <circle cx="22" cy="54" r="3.5" />
          </g>
          {/* Warm gold centers */}
          <g fill="#fef08a">
            <circle cx="30" cy="14" r="1.4" />
            <circle cx="60" cy="10" r="1.5" />
            <circle cx="44" cy="40" r="1.3" />
            <circle cx="22" cy="54" r="1.2" />
          </g>
          <circle cx="46" cy="18" r="2" fill="#fde047" className="animate-pulse" />
          <circle cx="72" cy="14" r="2" fill="#ef4444" className="animate-ping" />
        </svg>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. GENTLE FALLING HOA MAI / HOA ĐÀO PETALS IN BACKGROUND
             (z-10 so petals always stay strictly behind ProjectDetail video z-30)
             Pure GPU CSS keyframes (translate3d) for zero main-thread lag on mobile
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden select-none">
        <style>{`
          @keyframes spring-petal-gpu {
            0% {
              transform: translate3d(0, -10vh, 0) rotate(0deg);
            }
            50% {
              transform: translate3d(20px, 50vh, 0) rotate(180deg);
            }
            100% {
              transform: translate3d(-14px, 108vh, 0) rotate(360deg);
            }
          }
          .spring-petal-gpu {
            will-change: transform;
            animation-name: spring-petal-gpu;
            animation-timing-function: linear;
            animation-iteration-count: infinite;
          }
        `}</style>
        {SPRING_PETALS.map((petal, idx) => (
          <div
            key={`petal-${idx}`}
            className={`spring-petal-gpu absolute ${petal.size} opacity-50`}
            style={{
              left: petal.left,
              top: '-8vh',
              animationDuration: `${petal.duration}s`,
              animationDelay: `-${petal.delay}s`,
            }}
          >
            {petal.char}
          </div>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. FLOATING TẾT WIDGET: LÌ XÌ ĐỎ & HÁI LỘC ĐẦU XUÂN 2027
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="fixed bottom-6 left-6 z-40 flex flex-col items-start gap-2">
        {/* Tết Greeting Speech Bubble */}
        <AnimatePresence>
          {currentGreeting && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 10 }}
              className="bg-red-950/95 backdrop-blur-md border border-amber-400/70 rounded-xl px-4 py-2.5 shadow-[0_0_25px_rgba(245,158,11,0.35)] text-amber-50 text-xs max-w-xs flex items-center gap-2 mb-1"
            >
              <Sparkles className="w-4 h-4 text-yellow-300 shrink-0 animate-spin" />
              <span className="font-medium leading-relaxed">{currentGreeting}</span>
              <button
                onClick={() => setCurrentGreeting(null)}
                className="text-amber-300/70 hover:text-white ml-1 text-sm font-bold leading-none cursor-pointer"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Lucky Red Envelope Button */}
        <div className="relative group">
          {/* Glowing Golden-Crimson Aura */}
          <div className="absolute -inset-2 bg-gradient-to-r from-red-600 via-amber-500 to-yellow-400 rounded-full blur-md opacity-70 group-hover:opacity-100 transition duration-500 animate-pulse" />

          {/* Button */}
          <motion.button
            whileHover={{ scale: 1.08, rotate: [0, -4, 4, 0] }}
            whileTap={{ scale: 0.92 }}
            onClick={triggerLuckyLixi}
            className="relative px-3.5 py-2.5 bg-[#1c0606] border border-amber-400/70 rounded-full flex items-center gap-2.5 shadow-xl text-amber-300 cursor-pointer overflow-hidden"
            title="Nhấn để nhận lì xì & lời chúc Tết 2027 từ 3COVANGOC Studio!"
          >
            {/* Red envelope icon */}
            <span className="text-xl filter drop-shadow-[0_0_8px_rgba(245,158,11,0.8)] animate-bounce">
              🧧
            </span>
            <div className="text-left hidden sm:block pr-1">
              <div className="text-[9px] font-black uppercase tracking-widest text-amber-400 leading-none">
                Tết Đinh Mùi 2027
              </div>
              <div className="text-[11px] font-bold text-white flex items-center gap-1 leading-tight">
                Hái Lộc Đầu Xuân! 🌸
              </div>
            </div>

            {/* Sound toggle button */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                setSoundEnabled(!soundEnabled);
              }}
              className="text-amber-200/70 hover:text-yellow-300 p-1 rounded-full transition-colors"
              title={soundEnabled ? 'Tắt âm thanh Tết' : 'Bật âm thanh Tết'}
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            </div>
          </motion.button>
        </div>

        {/* Burst particles */}
        {particles.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 1, scale: 0.2, x: 0, y: 0 }}
            animate={{
              opacity: 0,
              scale: p.scale,
              x: p.x,
              y: p.y,
              rotate: p.rotation,
            }}
            transition={{ duration: 1.4, ease: 'easeOut' }}
            className="fixed bottom-12 left-12 pointer-events-none text-2xl z-50 select-none"
          >
            {p.emoji}
          </motion.div>
        ))}
      </div>
    </>
  );
}
