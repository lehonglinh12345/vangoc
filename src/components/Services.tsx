import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import Tilt3D from './Tilt3D';
import CauUtPortrait from './CauUtPortrait';

const SERVICE_PREVIEWS = [
  '/images/mascot-cau-ut.jpg',
  '/images/background.jpg',
  '/images/input_file_1.png',
  'https://img.youtube.com/vi/ENcG_Q9zgH0/maxresdefault.jpg',
  '/images/input_file_0.png',
  '/images/input_file_2.png',
];

export default function Services() {
  const { t } = useLanguage();
  const [activeIdx, setActiveIdx] = useState(0);

  const services = [
    {
      num: '01',
      title: t.services.items.animation.title,
      desc: t.services.items.animation.desc,
      preview: SERVICE_PREVIEWS[0],
      tag: '3D Pipeline',
    },
    {
      num: '02',
      title: t.services.items.motion.title,
      desc: t.services.items.motion.desc,
      preview: SERVICE_PREVIEWS[1],
      tag: 'Kinetic Type',
    },
    {
      num: '03',
      title: t.services.items.branding.title,
      desc: t.services.items.branding.desc,
      preview: SERVICE_PREVIEWS[2],
      tag: 'Visual System',
    },
    {
      num: '04',
      title: t.services.items.editing.title,
      desc: t.services.items.editing.desc,
      preview: SERVICE_PREVIEWS[3],
      tag: 'Color & Cut',
    },
    {
      num: '05',
      title: t.services.items.storytelling.title,
      desc: t.services.items.storytelling.desc,
      preview: SERVICE_PREVIEWS[4],
      tag: 'Script & Board',
    },
    {
      num: '06',
      title: t.services.items.production.title,
      desc: t.services.items.production.desc,
      preview: SERVICE_PREVIEWS[5],
      tag: 'Full Studio',
    },
  ];

  const renderTitle = () => {
    const title = t.services.title;
    if (title.includes('SÁNG TẠO')) {
      const parts = title.split('SÁNG TẠO');
      return (
        <>
          {parts[0]}
          <span className="font-serif italic font-semibold text-studio-red">
            SÁNG TẠO
          </span>
          {parts[1]}
        </>
      );
    }
    return title;
  };

  return (
    <section
      id="services"
      className="py-24 sm:py-32 relative overflow-hidden border-t border-white/5"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14 sm:mb-20">
          <div>
            <h2 className="editorial-tag mb-5">
              <span /> {t.services.tag}
            </h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-[-0.03em] uppercase text-white max-w-2xl leading-[1.02]">
              {renderTitle()}
            </h3>
          </div>
          <p className="text-neutral-400 text-xs sm:text-sm uppercase tracking-[0.26em] md:text-right">
            {t.services.desc}
          </p>
        </div>

        {/* Interactive Index + 3D Preview Stage (Zero icon grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* List */}
          <div className="lg:col-span-7 border-t border-white/10">
            {services.map((item, idx) => {
              const isActive = activeIdx === idx;
              return (
                <motion.button
                  key={item.num}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.5, delay: idx * 0.05 }}
                  className="w-full text-left py-6 sm:py-7 border-b border-white/10 group cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-5">
                    <div className="flex items-baseline gap-5 sm:gap-7">
                      <span
                        className={`text-xs font-mono tracking-widest transition-colors duration-300 ${
                          isActive ? 'text-studio-gold' : 'text-neutral-500'
                        }`}
                      >
                        {item.num}
                      </span>
                      <div>
                        <h4
                          className={`text-xl sm:text-2xl md:text-3xl font-bold tracking-tight transition-all duration-300 ${
                            isActive
                              ? 'text-white translate-x-1.5'
                              : 'text-white/55 group-hover:text-white/85'
                          }`}
                        >
                          {item.title}
                        </h4>
                        <motion.div
                          initial={false}
                          animate={{
                            height: isActive ? 'auto' : 0,
                            opacity: isActive ? 1 : 0,
                          }}
                          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="text-neutral-400 text-sm leading-relaxed pt-2.5 max-w-lg">
                            {item.desc}
                          </p>
                          {/* Inline preview on mobile/tablet */}
                          <div className="mt-4 aspect-[16/10] w-full max-w-sm rounded-xl overflow-hidden border border-white/10 lg:hidden">
                            {idx === 0 ? (
                              <CauUtPortrait />
                            ) : (
                              <img
                                src={item.preview}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        </motion.div>
                      </div>
                    </div>

                    <span
                      className={`text-sm font-mono transition-all duration-300 shrink-0 mt-1 ${
                        isActive
                          ? 'text-studio-gold translate-x-0 opacity-100'
                          : 'text-neutral-500 -translate-x-2 opacity-0 group-hover:opacity-60 group-hover:translate-x-0'
                      }`}
                    >
                      →
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Sticky 3D Preview Stage (desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-28">
            <Tilt3D
              maxTilt={10}
              glareOpacity={0.2}
              className="rounded-2xl overflow-hidden border border-white/15 bg-[#14110f] shadow-[0_34px_70px_-20px_rgba(0,0,0,0.85)]"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden">
                <AnimatePresence mode="wait">
                  {activeIdx === 0 ? (
                    <motion.div
                      key="cau-ut-live-preview"
                      initial={{ opacity: 0, scale: 1.04 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 w-full h-full"
                    >
                      <CauUtPortrait />
                    </motion.div>
                  ) : (
                    <motion.img
                      key={activeIdx}
                      src={services[activeIdx].preview}
                      alt={services[activeIdx].title}
                      initial={{ opacity: 0, scale: 1.07 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                </AnimatePresence>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between pointer-events-none">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#e6b355] mb-1">
                      {services[activeIdx].num} — {services[activeIdx].tag}
                    </p>
                    <p className="text-xl font-bold text-[#f4efe6] tracking-tight">
                      {services[activeIdx].title}
                    </p>
                  </div>
                </div>
              </div>
            </Tilt3D>
          </div>
        </div>
      </div>
    </section>
  );
}
