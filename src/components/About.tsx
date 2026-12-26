import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { PROJECTS } from '../data/projects';
import Tilt3D from './Tilt3D';

export default function About() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const [frontIndex, setFrontIndex] = useState<0 | 1>(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const mainFrameY = useTransform(scrollYProgress, [0, 1], [32, -32]);
  const secondaryFrameY = useTransform(scrollYProgress, [0, 1], [-24, 38]);

  const studioCards = [
    {
      id: 'nha-co-gio',
      title: 'Nhà Có Giỗ',
      subtitle: '3COVANGOC Studio',
      quote: t.about.power,
      image: '/images/input_file_2.png',
      fallbackImage: '/images/input_file_1.png',
      alt: 'Phim Nhà Có Giỗ — 3COVANGOC Studio',
      indexLabel: '01',
    },
    {
      id: 'ruc-sang-dem-thu',
      title: 'Rực Sáng Đêm Thu',
      subtitle: '3COVANGOC Studio · Trung Thu',
      quote: 'Ánh Sáng Của Ký Ức',
      image: 'https://img.youtube.com/vi/ENcG_Q9zgH0/maxresdefault.jpg',
      fallbackImage: 'https://img.youtube.com/vi/ENcG_Q9zgH0/hqdefault.jpg',
      alt: 'Phim Rực Sáng Đêm Thu — 3COVANGOC Studio',
      indexLabel: '02',
    },
  ];

  const totalViews = PROJECTS.reduce((sum, p) => sum + (p.views || 0), 0);
  const totalLikes = PROJECTS.reduce((sum, p) => sum + (p.likes || 0), 0);

  const formatCompact = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.', ',')}K+` : `${n}`;

  const renderTitle = () => {
    const title = t.about.title;
    if (title.includes('Studio Sáng Tạo')) {
      const parts = title.split('Studio Sáng Tạo');
      return (
        <>
          {parts[0]}
          <span className="font-serif italic font-semibold text-studio-red">
            Studio Sáng Tạo
          </span>
          {parts[1]}
        </>
      );
    }
    if (title.includes('Creative Studio')) {
      const parts = title.split('Creative Studio');
      return (
        <>
          {parts[0]}
          <span className="font-serif italic font-semibold text-studio-red">
            Creative Studio
          </span>
          {parts[1]}
        </>
      );
    }
    return title;
  };

  const cleanDesc = t.about.desc.includes('3covangoc Studio')
    ? t.about.desc.replace('3covangoc Studio', '').trim()
    : t.about.desc;

  return (
    <section
      id="about"
      ref={sectionRef}
      className="py-24 sm:py-32 lg:py-40 relative overflow-hidden border-t border-white/5"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-center">
          {/* Left Copy & Real Studio Metrics */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <h2 className="editorial-tag mb-7">
              <span /> {t.about.tag}
            </h2>

            <h3 className="text-3xl sm:text-4xl lg:text-[3.1rem] font-bold leading-[1.08] tracking-[-0.03em] text-white mb-7">
              {renderTitle()}
            </h3>

            <p className="text-neutral-400 text-sm sm:text-base leading-relaxed mb-10 max-w-lg border-l border-studio-red/50 pl-5">
              <strong className="text-white font-semibold tracking-wide mr-1">
                3COVANGOC Studio
              </strong>
              {cleanDesc}
            </p>

            {/* Typographic Metrics (no boxed glass cards) */}
            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-white/10 max-w-lg">
              <div>
                <p className="text-2xl sm:text-3xl font-black text-studio-gold tracking-tight tabular-nums">
                  0{PROJECTS.length}
                </p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-400 mt-1.5">
                  Phim ngắn 3D
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums">
                  {formatCompact(totalViews)}
                </p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-400 mt-1.5">
                  Lượt xem
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums">
                  {formatCompact(totalLikes)}
                </p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-400 mt-1.5">
                  Lượt thích
                </p>
              </div>
            </div>
          </motion.div>

          {/* Right Layered Interactive Swappable 3D Studio Composition */}
          <div className="lg:col-span-6 relative flex flex-col items-center lg:items-end">
            <div className="relative w-full max-w-md sm:max-w-lg aspect-[4/4.6] sm:aspect-[4/4.5]">
              {studioCards.map((card, idx) => {
                const isFront = idx === frontIndex;

                return (
                  <motion.div
                    key={card.id}
                    initial={false}
                    animate={
                      isFront
                        ? {
                            x: '0%',
                            y: 28,
                            scale: 1,
                            rotate: 0,
                            opacity: 1,
                            zIndex: 20,
                          }
                        : {
                            x: '32%',
                            y: 0,
                            scale: 0.86,
                            rotate: 3.5,
                            opacity: 0.78,
                            zIndex: 10,
                          }
                    }
                    whileHover={
                      !isFront
                        ? {
                            x: '38%',
                            y: -8,
                            scale: 0.9,
                            rotate: 5,
                            opacity: 0.96,
                          }
                        : undefined
                    }
                    transition={{
                      type: 'spring',
                      stiffness: 230,
                      damping: 26,
                      mass: 0.9,
                    }}
                    onClick={() => {
                      if (!isFront) setFrontIndex(idx as 0 | 1);
                    }}
                    role={!isFront ? 'button' : undefined}
                    tabIndex={!isFront ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (!isFront && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setFrontIndex(idx as 0 | 1);
                      }
                    }}
                    aria-label={
                      isFront
                        ? `${card.title} (đang hiển thị phía trước)`
                        : `Bấm để đưa ${card.title} lên trước`
                    }
                    title={!isFront ? `Bấm để đổi sang ${card.title}` : undefined}
                    className={`absolute top-0 left-0 w-[75%] sm:w-[74%] select-none ${
                      !isFront ? 'cursor-pointer group' : ''
                    }`}
                  >
                    <motion.div style={{ y: isFront ? mainFrameY : secondaryFrameY }}>
                      <Tilt3D
                        maxTilt={isFront ? 10 : 4}
                        glareOpacity={isFront ? 0.2 : 0.1}
                        className={`rounded-2xl overflow-hidden border bg-[#14110f] transition-colors duration-300 ${
                          isFront
                            ? 'border-white/20 shadow-[0_36px_70px_-20px_rgba(0,0,0,0.88)]'
                            : 'border-white/15 group-hover:border-studio-gold/60 shadow-[0_24px_50px_-18px_rgba(0,0,0,0.75)]'
                        }`}
                      >
                        <div className="relative aspect-[4/5] overflow-hidden">
                          <img
                            src={card.image}
                            alt={card.alt}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== card.fallbackImage) {
                                img.src = card.fallbackImage;
                              }
                            }}
                            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.04]"
                          />

                          {/* Subtle dimming layer when in back */}
                          <div
                            className={`absolute inset-0 transition-opacity duration-500 pointer-events-none ${
                              isFront ? 'bg-black/0 opacity-0' : 'bg-[#0b0908]/40 opacity-100 group-hover:opacity-45'
                            }`}
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent pointer-events-none" />

                          {/* Top index */}
                          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none">
                            <span className="text-[10px] font-mono tracking-[0.22em] px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-[#e6b355] border border-white/10">
                              {card.indexLabel}/02
                            </span>
                          </div>

                          {/* Bottom Caption */}
                          <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 pointer-events-none">
                            <p className="text-[10px] uppercase tracking-[0.26em] text-[#e6b355] mb-1 truncate">
                              {card.subtitle}
                            </p>
                            <p className="font-serif italic text-base sm:text-xl text-[#f4efe6] leading-snug">
                              “{card.quote}”
                            </p>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70 mt-1">
                              {card.title}
                            </p>
                          </div>
                        </div>
                      </Tilt3D>
                    </motion.div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
