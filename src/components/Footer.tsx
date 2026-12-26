import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  const footerRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ['start end', 'end end'],
  });
  const wordmarkX = useTransform(scrollYProgress, [0, 1], ['-4%', '2%']);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      ref={footerRef}
      className="relative z-10 border-t border-white/10 pt-20 sm:pt-24 pb-10 overflow-hidden"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-16 sm:mb-20">
          {/* Brand */}
          <div className="md:col-span-12 lg:col-span-5 flex flex-col items-start gap-5">
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-3.5 group cursor-pointer"
            >
              <div className="w-11 h-11 rounded-full overflow-hidden border border-white/15 bg-[#14110f] transition-transform duration-500 group-hover:scale-105">
                <img
                  src="/images/logo_new.jpg"
                  alt="3COVANGOC Studio"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <span className="text-lg font-bold tracking-[0.2em] uppercase text-white group-hover:text-studio-gold transition-colors">
                3COVANGOC
              </span>
            </button>

            <p className="text-neutral-400 text-sm max-w-sm leading-relaxed">
              {t.footer.desc}
            </p>
          </div>

          {/* Navigation */}
          <div className="md:col-span-4 lg:col-span-3">
            <h4 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-studio-gold mb-6">
              {t.footer.nav}
            </h4>
            <ul className="space-y-3">
              {[
                { name: t.nav.projects, id: 'projects' },
                { name: t.nav.services, id: 'services' },
                { name: t.nav.about, id: 'about' },
                { name: t.nav.team, id: 'team' },
                { name: t.nav.contact, id: 'contact' },
              ].map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="link-sweep text-xs uppercase tracking-[0.2em] text-neutral-400 hover:text-white transition-colors"
                  >
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Connect */}
          <div className="md:col-span-8 lg:col-span-4">
            <h4 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-studio-gold mb-6">
              {t.footer.connect}
            </h4>
            <div className="space-y-2.5 text-sm text-neutral-400 mb-7">
              <p>
                <a href="mailto:3covangocstudio@gmail.com" className="text-white hover:text-studio-gold transition-colors">
                  3covangocstudio@gmail.com
                </a>
              </p>
              <p>
                <a href="tel:0842992493" className="text-white hover:text-studio-gold transition-colors">
                  084 299 2493
                </a>
              </p>
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                Việt Nam
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
              {[
                { label: 'Facebook', url: 'https://www.facebook.com/3covangocstudio' },
                { label: 'YouTube', url: 'https://www.youtube.com/@3covangocstudio' },
                { label: 'TikTok', url: 'https://www.tiktok.com/@3covangocstudio' },
                { label: 'Instagram', url: 'https://www.instagram.com/3covangoc.studio/' },
                { label: 'Threads', url: 'https://www.threads.com/@3covangocstudio' },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-sweep hover:text-studio-gold"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Credits Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-neutral-500">
          <p className="text-center sm:text-left">
            {t.footer.copyright} · <span className="text-studio-gold/85">Xuân Đinh Mùi 2027</span>
          </p>

          <p>
            {t.footer.dev.subtitle}{' '}
            <span className="font-semibold text-white tracking-wider">
              {t.footer.dev.name}
            </span>
          </p>

          <div className="flex items-center gap-5">
            <Link
              to="/admin"
              className="text-[10px] font-semibold uppercase tracking-[0.22em] text-neutral-500 hover:text-studio-gold transition-colors"
            >
              Admin
            </Link>
            <button
              type="button"
              onClick={scrollToTop}
              className="link-sweep text-[10px] font-semibold uppercase tracking-[0.22em] text-white/75 hover:text-studio-gold cursor-pointer"
            >
              {t.footer.scrollToTop} ↑
            </button>
          </div>
        </div>
      </div>

      {/* Scroll-Driven Film Credits Watermark */}
      <motion.div
        style={{ x: wordmarkX }}
        aria-hidden="true"
        className="mt-10 select-none pointer-events-none text-[18vw] font-black tracking-[-0.05em] leading-[0.82] whitespace-nowrap text-white/[0.03] -mb-6"
      >
        3COVANGOC
      </motion.div>
    </footer>
  );
}
