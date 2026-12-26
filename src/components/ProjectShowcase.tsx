import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { PROJECTS } from '../data/projects';
import Tilt3D from './Tilt3D';

export default function ProjectShowcase() {
  const { t } = useLanguage();

  const scrollToContact = () => {
    const el = document.getElementById('contact');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="projects"
      className="py-24 sm:py-32 relative overflow-hidden border-t border-white/5"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14 sm:mb-20">
          <div>
            <div className="editorial-tag mb-5">
              <span /> Tác phẩm nổi bật
            </div>
            <h2 className="text-5xl sm:text-6xl lg:text-8xl font-black tracking-[-0.04em] uppercase leading-[0.88] text-white">
              {t.projects?.title || 'DANH MỤC'}
              <br />
              <span className="font-serif italic font-semibold text-studio-gold tracking-[-0.02em]">
                {t.projects?.span || 'SÁNG TẠO'}
              </span>
            </h2>
          </div>
          <p className="text-neutral-400 text-sm max-w-xs leading-relaxed">
            Những bộ phim hoạt hình 3D kể chuyện bằng cảm xúc, văn hóa và chất liệu thủ công Việt Nam.
          </p>
        </div>

        {/* Staggered 2-Column 3D Cinema Posters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14 items-start">
          {PROJECTS.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: idx * 0.12, ease: [0.22, 1, 0.36, 1] }}
              viewport={{ once: true, margin: '-60px' }}
              className={idx === 1 ? 'md:mt-16' : ''}
            >
              <Link to={`/project/${item.id}`} className="block group">
                <Tilt3D
                  maxTilt={8}
                  glareOpacity={0.2}
                  className="rounded-2xl overflow-hidden border border-white/15 bg-[#14110f] shadow-[0_36px_80px_-24px_rgba(0,0,0,0.88)]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden">
                    <img
                      src={item.mainImage}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.06]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-80 group-hover:opacity-90 transition-opacity duration-500" />

                    {/* Top Index */}
                    <div className="absolute top-5 left-5 right-5 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.26em] text-[#f4efe6]/80">
                      <span>0{idx + 1}</span>
                      <span>{item.year}</span>
                    </div>

                    {/* Poster Title */}
                    <div className="absolute bottom-6 left-6 right-6 sm:bottom-8 sm:left-8 sm:right-8">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#e6b355] mb-2">
                        {item.category}
                      </p>
                      <h3 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#f4efe6] group-hover:text-[#e6b355] transition-colors">
                        {item.title}
                      </h3>

                      <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#f4efe6]/80">
                        <span>
                          {item.views ? `${Number(item.views).toLocaleString('vi-VN')} lượt xem` : ''}
                        </span>
                        <span className="transition-transform duration-300 group-hover:translate-x-1.5 text-[#e6b355]">
                          Xem phim →
                        </span>
                      </div>
                    </div>
                  </div>
                </Tilt3D>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Upcoming Slate Bar (replaces dashed box + alert popup) */}
        <motion.button
          type="button"
          onClick={scrollToContact}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="mt-16 sm:mt-24 w-full text-left py-8 px-6 sm:px-10 rounded-2xl studio-card flex flex-col sm:flex-row sm:items-center justify-between gap-6 group cursor-pointer"
        >
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.28em] text-studio-gold mb-2">
              03 — Đang sản xuất · 2027
            </p>
            <h4 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Dự án phim ngắn tiếp theo đang thành hình
            </h4>
            <p className="text-neutral-400 text-sm mt-1.5">
              Muốn đồng hành hoặc đặt sản xuất phim hoạt hình 3D cùng 3COVANGOC?
            </p>
          </div>
          <span className="link-sweep text-xs font-semibold uppercase tracking-[0.22em] text-studio-gold shrink-0">
            Liên hệ hợp tác →
          </span>
        </motion.button>
      </div>
    </section>
  );
}
