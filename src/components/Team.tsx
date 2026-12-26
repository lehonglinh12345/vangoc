import { motion } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { TeamMember } from '../types';
import Tilt3D from './Tilt3D';

export default function Team() {
  const { t } = useLanguage();

  const membersMeta: { image: string; position: 'top' | 'center' | 'bottom'; facebook?: string }[] = [
    { image: '/images/lekimtho.png', position: 'center', facebook: 'https://www.facebook.com/kimtho.le.946' },
    { image: '/images/letienphat.png', position: 'top', facebook: 'https://www.facebook.com/tien.phat.le.181361' },
    { image: '/images/trichibao.png', position: 'top', facebook: 'https://www.facebook.com/TrinhChiBao2611' },
  ];

  const teamList: TeamMember[] = t.team.members.map((m, idx) => ({
    name: m.name,
    role: m.role,
    image: membersMeta[idx]?.image || '/images/logo.png',
    position: membersMeta[idx]?.position || 'center',
    facebook: membersMeta[idx]?.facebook,
  }));

  const renderTitle = () => {
    const title = t.team.title;
    if (title.includes('NHÀ BA CÔ')) {
      const parts = title.split('NHÀ BA CÔ');
      return (
        <>
          {parts[0]}
          <span className="font-serif italic font-semibold text-studio-red">
            NHÀ BA CÔ
          </span>
          {parts[1]}
        </>
      );
    }
    return title;
  };

  return (
    <section
      id="team"
      className="py-24 sm:py-32 relative border-t border-white/5"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14 sm:mb-20">
          <div>
            <h2 className="editorial-tag mb-5">
              <span /> {t.team.tag}
            </h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-[-0.03em] uppercase text-white">
              {renderTitle()}
            </h3>
          </div>
          <p className="text-neutral-400 text-xs sm:text-sm uppercase tracking-[0.26em]">
            {t.team.desc}
          </p>
        </div>

        {/* 3D Portrait Cards (Zero glass thick border, zero social icon) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10 max-w-6xl mx-auto">
          {teamList.map((person, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
              viewport={{ once: true, margin: '-60px' }}
              className="group"
            >
              <Tilt3D
                maxTilt={9}
                glareOpacity={0.18}
                className="rounded-2xl overflow-hidden border border-white/10 bg-[#14110f] shadow-[0_28px_60px_-22px_rgba(0,0,0,0.8)]"
              >
                <div className="relative aspect-[3/4] overflow-hidden">
                  <img
                    src={person.image}
                    alt={person.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    style={{ objectPosition: person.position }}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <span className="absolute top-4 left-4 text-[10px] font-mono text-[#f4efe6]/70">
                    0{idx + 1}
                  </span>
                </div>
              </Tilt3D>

              <div className="mt-5 flex items-baseline justify-between gap-4">
                <div>
                  <h4 className="text-lg font-bold text-white tracking-tight">
                    {person.name}
                  </h4>
                  <p className="text-neutral-400 text-[11px] uppercase tracking-[0.18em] mt-1">
                    {person.role}
                  </p>
                </div>

                {person.facebook && (
                  <a
                    href={person.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-sweep text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-400 hover:text-studio-gold shrink-0"
                  >
                    Facebook →
                  </a>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
