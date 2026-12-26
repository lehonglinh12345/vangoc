import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { PROJECTS } from '../data/projects';
import Tilt3D from './Tilt3D';

export default function About() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const mainFrameY = useTransform(scrollYProgress, [0, 1], [32, -32]);
  const secondaryFrameY = useTransform(scrollYProgress, [0, 1], [-24, 38]);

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

          {/* Right Layered 3D Studio Composition */}
          <div className="lg:col-span-6 relative flex justify-center lg:justify-end">
            <div className="relative w-full max-w-md sm:max-w-lg pt-8 pb-12 sm:pr-8">
              {/* Back Depth Layer: Secondary Film Frame */}
              <motion.div
                style={{ y: secondaryFrameY }}
                className="hidden sm:block absolute top-0 right-0 w-[62%] aspect-[4/5] rounded-2xl overflow-hidden border border-white/10 opacity-75 shadow-2xl"
              >
                <img
                  src="/images/input_file_1.png"
                  alt="Phim Nhà Có Giỗ — 3COVANGOC"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-[#0b0908]/35" />
              </motion.div>

              {/* Front Hero Layer: Studio Artwork */}
              <motion.div
                style={{ y: mainFrameY }}
                initial={{ clipPath: 'inset(12% 0% 0% 0% round 1.25rem)', opacity: 0.4 }}
                whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 1.25rem)', opacity: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 w-[86%] sm:w-[76%]"
              >
                <Tilt3D
                  maxTilt={11}
                  glareOpacity={0.2}
                  className="rounded-2xl overflow-hidden border border-white/15 bg-[#14110f] shadow-[0_36px_70px_-20px_rgba(0,0,0,0.85)]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden">
                    <img
                      src="/images/input_file_2.png"
                      alt="Không gian sáng tạo 3COVANGOC Studio"
                      className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-5 left-5 right-5 pointer-events-none">
                      <p className="text-[10px] uppercase tracking-[0.28em] text-[#e6b355] mb-1">
                        3COVANGOC Studio
                      </p>
                      <p className="font-serif italic text-lg sm:text-xl text-[#f4efe6] leading-snug">
                        “{t.about.power}”
                      </p>
                    </div>
                  </div>
                </Tilt3D>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
