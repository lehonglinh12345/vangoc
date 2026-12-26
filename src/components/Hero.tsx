import { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'motion/react';
import { Play } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import Tilt3D from './Tilt3D';

interface HeroProps {
  onOpenTrailerModal: (index: number) => void;
}

export default function Hero({ onOpenTrailerModal }: HeroProps) {
  const { t } = useLanguage();
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.02, 1.12]);
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);
  const stageY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  const scrollHintOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);

  const [bgIndex, setBgIndex] = useState(0);
  const [introDone, setIntroDone] = useState(() => Boolean(window.__introFinished));

  const backgrounds = ['/images/background.jpg', '/images/input_file_2.png'];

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
    }, 8000);
    return () => clearInterval(interval);
  }, [introDone]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      ref={heroRef}
      className="relative min-h-[100svh] flex items-center overflow-hidden pt-20 pb-16 sm:pt-24 sm:pb-20"
    >
      {/* Parallax Film Backdrop */}
      <motion.div
        style={{ y: bgY, scale: bgScale }}
        className="absolute inset-0 z-0 will-change-transform bg-[#0b0908]"
      >
        <AnimatePresence mode="popLayout">
          <motion.img
            key={bgIndex}
            src={backgrounds[bgIndex]}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.42 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.8, ease: 'easeInOut' }}
            alt="3COVANGOC Studio Scene"
            className="absolute inset-0 w-full h-full object-cover md:object-[center_22%] saturate-[0.88] contrast-[1.06]"
          />
        </AnimatePresence>
        {/* Warm cinematic vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0908] via-[#0b0908]/45 to-[#0b0908]/70" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0908]/90 via-[#0b0908]/40 to-transparent" />
      </motion.div>

      <div className="container mx-auto px-5 sm:px-8 lg:px-12 relative z-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 xl:gap-16 items-center">
          {/* Left Column: Clean Kinetic Typography */}
          <motion.div
            style={{ y: copyY }}
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.1, delayChildren: 0.15 },
              },
            }}
            className="lg:col-span-7 text-left"
          >
            <motion.div
              variants={{
                hidden: { opacity: 0, x: -16 },
                visible: { opacity: 1, x: 0, transition: { duration: 0.7 } },
              }}
              className="editorial-tag mb-4 sm:mb-5 keep-light"
            >
              <span />
              {t.hero.tag} · Xuân 2027
            </motion.div>

            <motion.h1
              variants={{
                hidden: { opacity: 0, y: 28 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 1, ease: [0.22, 1, 0.36, 1] },
                },
              }}
              className="text-[2.4rem] sm:text-5xl md:text-6xl xl:text-[4.5rem] font-black text-[#f4efe6] leading-[0.96] tracking-[-0.04em] mb-5 sm:mb-6"
            >
              <span className="block">{t.hero.title1}</span>
              <span className="block font-serif italic font-semibold text-[#e6b355] tracking-[-0.02em] py-0.5">
                {t.hero.title2}
              </span>
              <span className="block">{t.hero.title3}</span>
            </motion.h1>

            <motion.p
              variants={{
                hidden: { opacity: 0, y: 18 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.8 } },
              }}
              className="max-w-md text-[#e6ddd0]/72 text-sm sm:text-[15px] leading-relaxed mb-6 sm:mb-8 pl-4 border-l border-[#d99b26]/60"
            >
              {t.hero.desc}
            </motion.p>

            <motion.div
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
              }}
              className="flex flex-wrap items-center gap-4 sm:gap-6"
            >
              <motion.button
                type="button"
                onClick={() => scrollToSection('projects')}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="px-7 sm:px-9 py-3.5 sm:py-4 bg-studio-red hover:bg-[#a61e1e] text-[#f9f5ee] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] rounded-sm transition-colors cursor-pointer shadow-[0_14px_30px_-10px_rgba(201,42,42,0.55)]"
              >
                {t.hero.viewProjects}
              </motion.button>

              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="link-sweep text-[#f4efe6]/85 hover:text-[#e6b355] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] py-2 cursor-pointer"
              >
                {t.hero.sendEmail} →
              </button>
            </motion.div>

            {/* Minimal Film Index Switcher */}
            <motion.div
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { delay: 0.5, duration: 0.7 } },
              }}
              className="mt-7 sm:mt-8 flex items-center gap-6 text-[10px] uppercase tracking-[0.24em]"
            >
              {[
                { idx: 0, label: '01 · Nhà Có Giỗ' },
                { idx: 1, label: '02 · Rực Sáng Đêm Thu' },
              ].map((film) => (
                <button
                  key={film.idx}
                  type="button"
                  onClick={() => setBgIndex(film.idx)}
                  className={`pb-1.5 border-b transition-colors cursor-pointer ${
                    bgIndex === film.idx
                      ? 'text-[#e6b355] border-[#e6b355]'
                      : 'text-[#f4efe6]/45 border-transparent hover:text-[#f4efe6]/80'
                  }`}
                >
                  {film.label}
                </button>
              ))}
            </motion.div>
          </motion.div>

          {/* Right Column: Interactive 3D Trailer Card */}
          <motion.div
            style={{ y: stageY }}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.05, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 relative perspective-stage"
          >
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              <Tilt3D
                maxTilt={9}
                glareOpacity={0.18}
                onClick={() => onOpenTrailerModal(bgIndex)}
                className="group cursor-pointer rounded-2xl overflow-hidden border border-[#f4efe6]/15 bg-[#120f0d] shadow-[0_38px_80px_-22px_rgba(0,0,0,0.9)]"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {/* Instant poster backdrop while YouTube iframe initializes */}
                  <img
                    src={
                      bgIndex === 0
                        ? '/images/input_file_1.png'
                        : 'https://img.youtube.com/vi/ENcG_Q9zgH0/maxresdefault.jpg'
                    }
                    alt={bgIndex === 0 ? 'Trailer Nhà Có Giỗ' : 'Trailer Rực Sáng Đêm Thu'}
                    className="absolute inset-0 w-full h-full object-cover opacity-80"
                  />

                  {/* Auto-playing muted YouTube trailer preview */}
                  {introDone && (
                    <>
                      <iframe
                        src="https://www.youtube.com/embed/qqd58kOtakM?autoplay=1&mute=1&controls=0&loop=1&playlist=qqd58kOtakM&playsinline=1&rel=0"
                        loading="lazy"
                        className={`absolute inset-0 w-full h-full border-0 transition-opacity duration-700 pointer-events-none ${
                          bgIndex === 0 ? 'opacity-100 z-10' : 'opacity-0 z-0'
                        }`}
                        allow="autoplay; encrypted-media"
                        title="Trailer Nhà Có Giỗ"
                      />
                      <iframe
                        src="https://www.youtube.com/embed/v7f4NHtvGR8?autoplay=1&mute=1&controls=0&loop=1&playlist=v7f4NHtvGR8&playsinline=1&rel=0"
                        loading="lazy"
                        className={`absolute inset-0 w-full h-full border-0 transition-opacity duration-700 pointer-events-none ${
                          bgIndex === 1 ? 'opacity-100 z-10' : 'opacity-0 z-0'
                        }`}
                        allow="autoplay; encrypted-media"
                        title="Trailer Rực Sáng Đêm Thu"
                      />
                    </>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent z-20 pointer-events-none" />

                  {/* Play Control */}
                  <div className="absolute inset-0 flex items-center justify-center z-20">
                    <div className="w-14 h-14 rounded-full bg-studio-red/90 group-hover:bg-studio-red text-[#f9f5ee] flex items-center justify-center shadow-[0_12px_32px_rgba(201,42,42,0.5)] transition-transform duration-300 group-hover:scale-110">
                      <Play size={18} className="ml-0.5 fill-current" />
                    </div>
                  </div>

                  {/* Minimal Caption */}
                  <div className="absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between pointer-events-none">
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.28em] text-[#e6b355]/90 mb-1">
                        {t.hero.trailer}
                      </p>
                      <h3 className="text-sm sm:text-base font-bold uppercase tracking-tight text-[#f4efe6]">
                        {bgIndex === 0 ? 'Nhà Có Giỗ' : 'Rực Sáng Đêm Thu'}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-[#f4efe6]/70">
                      {bgIndex === 0 ? '01' : '02'}
                    </span>
                  </div>
                </div>
              </Tilt3D>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Minimal Scroll Hairline */}
      <motion.button
        type="button"
        style={{ opacity: scrollHintOpacity }}
        onClick={() => scrollToSection('about')}
        className="hidden sm:flex absolute bottom-7 left-1/2 -translate-x-1/2 flex-col items-center gap-2 z-20 cursor-pointer group"
      >
        <span className="text-[9px] uppercase tracking-[0.3em] text-[#f4efe6]/50 group-hover:text-[#e6b355] transition-colors">
          {t.hero.scroll}
        </span>
        <motion.div
          animate={{ scaleY: [0.6, 1, 0.6] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="h-9 w-px origin-top bg-gradient-to-b from-[#d99b26] to-transparent"
        />
      </motion.button>
    </section>
  );
}
