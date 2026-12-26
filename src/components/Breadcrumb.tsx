import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Home, ChevronRight } from 'lucide-react';
import { PROJECTS } from '../data/projects';

interface BreadcrumbItem {
  label: string;
  href?: string;
  icon?: React.ReactNode;
}

// Map route segments → display labels
const routeLabels: Record<string, string> = {
  brand: 'Thương Hiệu',
  profile: 'Hồ Sơ',
  project: 'Dự Án',
  admin: 'Quản Trị',
};

function useBreadcrumbs(): BreadcrumbItem[] {
  const location = useLocation();
  const pathname = location.pathname;

  // Trang chủ → không có breadcrumb
  if (pathname === '/') return [];

  const crumbs: BreadcrumbItem[] = [
    { label: 'Trang Chủ', href: '/', icon: <Home size={12} /> },
  ];

  const segments = pathname.split('/').filter(Boolean);

  segments.forEach((seg, idx) => {
    const isLast = idx === segments.length - 1;
    const href = '/' + segments.slice(0, idx + 1).join('/');

    // Nếu là segment id sau /project/ → hiển thị tên dự án thực tế
    if (segments[0] === 'project' && idx === 1) {
      const decodedId = decodeURIComponent(seg);
      const matched = PROJECTS.find((p) => p.id === decodedId);
      crumbs.push({
        label: matched ? matched.title : decodedId.replace(/-/g, ' '),
        href: isLast ? undefined : href,
      });
      return;
    }

    const label = routeLabels[seg] ?? seg.charAt(0).toUpperCase() + seg.slice(1);
    crumbs.push({ label, href: isLast ? undefined : href });
  });

  return crumbs;
}

export default function Breadcrumb() {
  const crumbs = useBreadcrumbs();
  const location = useLocation();

  // Không render ở trang chủ
  if (crumbs.length === 0) return null;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full z-20 pt-[72px] sm:pt-[84px] md:pt-[88px] bg-transparent border-b border-white/5"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 py-2.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {crumbs.map((crumb, idx) => {
              const isLast = idx === crumbs.length - 1;

              return (
                <span
                  key={idx}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  {idx > 0 && (
                    <ChevronRight
                      size={12}
                      className="text-white/25 shrink-0"
                    />
                  )}

                  {isLast ? (
                    <span className="flex items-center gap-1.5 text-studio-gold max-w-[55vw] sm:max-w-none truncate">
                      {crumb.icon && (
                        <span className="opacity-75 shrink-0">{crumb.icon}</span>
                      )}
                      <span className="truncate">{crumb.label}</span>
                    </span>
                  ) : (
                    <Link
                      to={crumb.href ?? '/'}
                      className="flex items-center gap-1.5 text-white/45 hover:text-white/85 transition-colors duration-200 group"
                    >
                      {crumb.icon && (
                        <span className="group-hover:text-studio-gold transition-colors duration-200 shrink-0">
                          {crumb.icon}
                        </span>
                      )}
                      <span className="group-hover:underline underline-offset-2 decoration-white/25">
                        {crumb.label}
                      </span>
                    </Link>
                  )}
                </span>
              );
            })}
          </nav>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
