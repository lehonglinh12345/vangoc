import { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'motion/react';
import { Play } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface HeroProps {
  onOpenTrailerModal: (index: number) => void;
}

export default function Hero({ onOpenTrailerModal }: HeroProps) {
  const { t } = useLanguage();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollY } = useScroll();
  const scrollIndicatorOpacity = useTransform(scrollY, [0, 250], [1, 0]);

  const [bgIndex, setBgIndex] = useState(0);
  const [introDone, setIntroDone] = useState(() => Boolean(window.__introFinished));
  const backgrounds = [
    '/images/background.jpg',
    '/images/input_file_2.png'
  ];

  useEffect(() => {
    if (window.__introFinished) {
      setIntroDone(true);
      return;
    }
    const onIntroFinished = () => setIntroDone(true);
    window.addEventListener('intro-finished', onIntroFinished, { once: true });
    return () => window.removeEventListener('intro-finished', onIntroFinished);
  }, []);

  useEffect(() => {
    if (!introDone) return;
    const interval = setInterval(() => {
      setBgIndex((prev) => (prev === 0 ? 1 : 0));
    }, 6000);
    return () => clearInterval(interval);
  }, [introDone]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      id="home"
      ref={heroRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden pt-24 sm:pt-28 pb-16 sm:pb-20"
    >
      {/* Background with Ambient Gradients */}
      <div className="absolute inset-0 z-0 bg-[#0A0A0A]">
        <div className="absolute inset-0 z-0 will-change-transform bg-[#0A0A0A]">
          <AnimatePresence mode="popLayout">
            <motion.img
              key={bgIndex}
              src={backgrounds[bgIndex]}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 0.6, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 6, ease: "easeInOut" }}
              alt="Hero Background"
              className="absolute inset-0 w-full h-full object-cover md:object-[center_20%] filter brightness-90"
            />
          </AnimatePresence>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/25 to-[#0A0A0A]/40 opacity-85 z-10" />

        {/* Subtle warm golden ambient bokeh particles */}
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {[...Array(5)].map((_, i) => (
            <motion.div
              key={`spring-bokeh-${i}`}
              className="absolute -bottom-10 rounded-full"
              style={{
                left: `${(i * 19 + 10) % 90}vw`,
                width: `${4 + (i % 3) * 2}px`,
                height: `${4 + (i % 3) * 2}px`,
                background: i % 2 === 0 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(244, 166, 180, 0.45)',
                boxShadow: i % 2 === 0 ? '0 0 12px rgba(251, 191, 36, 0.6)' : '0 0 10px rgba(244, 166, 180, 0.5)',
              }}
              animate={{
                y: ['0vh', '-115vh'],
                opacity: [0, 0.75, 0.5, 0],
              }}
              transition={{
                duration: 18 + i * 4,
                repeat: Infinity,
                ease: 'linear',
                delay: -(i * 4),
              }}
            />
          ))}
        </div>

        {/* Radial Lighting Orbs - Refined Crimson & Warm Gold */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[radial-gradient(circle,rgba(185,28,28,0.16)_0%,rgba(0,0,0,0)_70%)] rounded-full z-1 transform-gpu pointer-events-none hidden md:block" />
        <div className="absolute bottom-1/4 right-1/4 w-[30rem] h-[30rem] bg-[radial-gradient(circle,rgba(245,158,11,0.12)_0%,rgba(0,0,0,0)_70%)] rounded-full z-1 transform-gpu pointer-events-none hidden md:block" />
      </div>

      {/* Minimal Floating Geometric Accents */}
      <motion.div
        className="absolute top-1/3 left-10 w-24 h-24 border border-amber-400/15 rotate-45 rounded-lg md:backdrop-blur-[2px] z-10 pointer-events-none hidden lg:block"
        animate={{ rotate: 405, y: [0, -18, 0] }}
        transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="absolute bottom-1/4 right-10 w-32 h-32 border border-red-500/15 -rotate-12 rounded-full md:backdrop-blur-[2px] z-10 pointer-events-none hidden lg:block"
        animate={{ scale: [1, 1.05, 1], y: [0, 16, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="container mx-auto px-5 sm:px-6 relative z-20">
        <div className="grid grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">

          {/* Left Column: Typography and CTAs */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.12, delayChildren: 0.2 },
              },
            }}
            className="col-span-12 xl:col-span-7 text-left will-change-opacity"
          >
            {/* Editorial Seasonal Pill */}
            <motion.div
              variants={{
                hidden: { opacity: 0, y: -10 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
              }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 mb-5 rounded-full bg-black/40 border border-amber-400/25 text-amber-200/90 text-[10px] sm:text-[11px] font-semibold tracking-[0.26em] uppercase backdrop-blur-md select-none"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              <span>Xuân Đinh Mùi · 2027</span>
            </motion.div>

            {/* Tag */}
            <motion.h2
              variants={{
                hidden: { opacity: 0, x: -20 },
                visible: { opacity: 1, x: 0, transition: { duration: 0.8 } },
              }}
              className="editorial-tag mb-4 sm:mb-6"
            >
              <span /> {t.hero.tag}
            </motion.h2>

            {/* Main Headline */}
            <motion.h1
              variants={{
                hidden: { opacity: 0, y: 30 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 1.2, ease: [0.76, 0, 0.24, 1] },
                },
              }}
              className="text-4xl sm:text-6xl md:text-7xl xl:text-8xl font-black text-white mb-6 sm:mb-8 leading-[0.94] tracking-tighter will-change-transform"
            >
              {t.hero.title1} <br />
              <span className="inline-block pr-2 py-0.5 text-transparent bg-clip-text bg-gradient-to-r from-studio-red via-amber-400 to-rose-400 italic font-serif">
                {t.hero.title2}
              </span>
              <br />
              {t.hero.title3}
            </motion.h1>

            {/* Description */}
            <motion.p
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.8 } },
              }}
              className="max-w-md text-white/65 text-sm md:text-base mb-8 sm:mb-10 font-light leading-relaxed border-l border-amber-400/50 pl-4"
            >
              {t.hero.desc}
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              variants={{
                hidden: { opacity: 0, scale: 0.95 },
                visible: { opacity: 1, scale: 1, transition: { duration: 0.5 } },
              }}
              className="flex flex-wrap items-center gap-3 sm:gap-5"
            >
              <div className="group relative">
                <div className="absolute -inset-1.5 bg-studio-red opacity-20 blur group-hover:opacity-45 transition duration-500 rounded-md" />
                <motion.button
                  onClick={() => scrollToSection('projects')}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="relative px-6 sm:px-9 py-3.5 sm:py-4 bg-studio-red text-white font-bold uppercase tracking-[0.18em] text-[11px] sm:text-xs transition-all cursor-pointer shadow-lg shadow-studio-red/25 rounded-sm"
                >
                  {t.hero.viewProjects}
                </motion.button>
              </div>

              <motion.button
                onClick={() => scrollToSection('contact')}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="px-6 sm:px-9 py-3.5 sm:py-4 border border-white/20 text-white font-bold uppercase tracking-[0.18em] text-[11px] sm:text-xs hover:bg-white/10 transition-all text-center cursor-pointer rounded-sm"
              >
                {t.hero.sendEmail}
              </motion.button>
            </motion.div>
          </motion.div>

          {/* Right Column: Video Trailer Display Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.4, ease: [0.76, 0, 0.24, 1] }}
            viewport={{ once: true }}
            className="col-span-12 xl:col-span-5 relative mt-4 xl:mt-0 w-full max-w-full sm:max-w-lg xl:max-w-[490px] 2xl:max-w-[540px] mx-auto xl:ml-auto xl:mr-0 will-change-transform"
          >
            <div className="relative group cursor-pointer" onClick={() => onOpenTrailerModal(bgIndex)}>
              {/* Radial glow */}
              <div className="absolute -inset-4 bg-[radial-gradient(circle,rgba(220,38,38,0.25)_0%,rgba(0,0,0,0)_70%)] opacity-100 xl:opacity-40 xl:group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />

              {/* Video Container Frame */}
              <div className="relative aspect-video w-full rounded-xl md:rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl">
                {introDone && (
                  <>
                    {/* Embed YouTube trailer for Nhà Có Giỗ */}
                    <iframe
                      src="https://www.youtube.com/embed/TM142-7LiiQ?autoplay=1&mute=1&controls=0&loop=1&playlist=TM142-7LiiQ&playsinline=1"
                      loading="lazy"
                      className={`absolute inset-0 w-full h-full border-none overflow-hidden transition-opacity duration-700 pointer-events-none ${bgIndex === 0 ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
                      allow="autoplay; encrypted-media"
                      title="Trailer Nhà Có Giỗ"
                    />

                    {/* Embed YouTube trailer for Rực Sáng Đêm Thu */}
                    <iframe
                      src="https://www.youtube.com/embed/v7f4NHtvGR8?autoplay=1&mute=1&controls=0&loop=1&playlist=v7f4NHtvGR8&playsinline=1"
                      loading="lazy"
                      className={`absolute inset-0 w-full h-full border-none overflow-hidden transition-opacity duration-700 pointer-events-none ${bgIndex === 1 ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
                      allow="autoplay; encrypted-media"
                      title="Trailer Rực Sáng Đêm Thu"
                    />
                  </>
                )}

                {/* Vignette Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                {/* Scanline CRT overlay effect */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.06] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.3)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%] z-10" />

                {/* Play button overlay */}
                <div className="absolute inset-0 flex items-center justify-center z-20">
                  <div className="w-12 h-12 rounded-full bg-studio-red/90 group-hover:bg-studio-red text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-all duration-300">
                    <Play size={18} className="ml-0.5 fill-white" />
                  </div>
                </div>

                {/* Video Info Overlay */}
                <div className="absolute bottom-3 md:bottom-4 left-3 md:left-4 right-3 md:right-4 pointer-events-none z-20 flex justify-between items-end">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <div className="w-2 h-2 rounded-full bg-studio-red animate-ping" />
                      <span className="text-[9px] text-white/60 uppercase font-bold tracking-widest">
                        {t.hero.deepProject}
                      </span>
                    </div>
                    <h3 className="text-sm md:text-base font-bold text-white uppercase tracking-tight drop-shadow-md transition-all duration-500">
                      {bgIndex === 0 ? "TRAILER NHÀ CÓ GIỖ" : "TRAILER RỰC SÁNG ĐÊM THU"}
                    </h3>
                  </div>

                  <span className="text-[9px] uppercase font-bold tracking-wider text-studio-gold bg-black/70 px-2 py-0.5 rounded border border-studio-gold/30">
                    {t.hero.trailer}
                  </span>
                </div>
              </div>

              {/* High-tech Corner Accents */}
              <div className="absolute -top-1.5 -right-1.5 md:-top-2 md:-right-2 w-6 h-6 md:w-8 md:h-8 border-t-2 border-r-2 border-studio-red opacity-80 group-hover:opacity-100 transition-all duration-500" />
              <div className="absolute -bottom-1.5 -left-1.5 md:-bottom-2 md:-left-2 w-6 h-6 md:w-8 md:h-8 border-b-2 border-l-2 border-studio-red opacity-80 group-hover:opacity-100 transition-all duration-500" />
            </div>
          </motion.div>
        </div>
      </div>

      {/* Downward Scroll Indicator */}
      <motion.div
        style={{ opacity: scrollIndicatorOpacity }}
        onClick={() => scrollToSection('about')}
        className="hidden sm:flex absolute bottom-6 left-1/2 -translate-x-1/2 flex-col items-center gap-2 will-change-opacity cursor-pointer z-20 group"
      >
        <span className="text-[9px] uppercase tracking-[0.3em] text-white/40 group-hover:text-studio-gold transition-colors">
          {t.hero.scroll}
        </span>
        <div className="h-10 w-px bg-gradient-to-b from-studio-gold to-transparent" />
      </motion.div>
    </section>
  );
}
