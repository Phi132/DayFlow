import { BarChart3, CalendarClock, User } from 'lucide-react';
import { LayoutGroup, motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDayFlowStore } from '../../store/useDayFlowStore';

export type MobileTab = 'timeline' | 'stats' | 'profile';

const LIQUID_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

/**
 * iPhone-Style Floating Capsule Mobile Dock (iOS Liquid Glass):
 * - Fully rounded pill (rounded-full) floating above the bottom edge.
 * - Persists seamlessly across Dashboard ('/') and Profile ('/profile') routes.
 * - Uses GPU-composited backdrop-blur-2xl (fixed chrome, zero scroll lag).
 */
export function MobileBottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeMobileTab = useDayFlowStore((s) => s.activeMobileTab);
  const setActiveMobileTab = useDayFlowStore((s) => s.setActiveMobileTab);

  const isProfileRoute = location.pathname === '/profile';
  const activeTab: MobileTab = isProfileRoute ? 'profile' : activeMobileTab;

  const tabs: Array<{
    id: MobileTab;
    label: string;
    icon: typeof CalendarClock;
  }> = [
    { id: 'timeline', label: 'Lịch trình', icon: CalendarClock },
    { id: 'stats', label: 'Tổng quan', icon: BarChart3 },
    { id: 'profile', label: 'Hồ sơ', icon: User },
  ];

  const handleClick = (id: MobileTab) => {
    if (id === 'profile') {
      if (!isProfileRoute) {
        navigate('/profile');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setActiveMobileTab(id);
    if (isProfileRoute) {
      navigate('/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <nav
      aria-label="Thanh điều hướng di động"
      style={{
        backdropFilter: 'blur(32px) saturate(165%)',
        WebkitBackdropFilter: 'blur(32px) saturate(165%)',
      }}
      className="fixed bottom-5 left-1/2 z-40 w-[calc(100%-32px)] max-w-[336px] -translate-x-1/2 transform-gpu rounded-full border border-teal-900/12 bg-[#EAF3F1]/82 p-1.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_14px_34px_-6px_rgba(15,76,70,0.22)] backdrop-blur-2xl lg:hidden dark:border-white/15 dark:bg-[#07131E]/78 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_18px_40px_-6px_rgba(0,0,0,0.78)]"
    >
      <LayoutGroup id="iphone-mobile-dock">
        <div className="grid grid-cols-3 gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleClick(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10.5px] font-bold transition-opacity focus:outline-none ${
                  isActive
                    ? 'text-teal-950 dark:text-white'
                    : 'text-slate-700/80 hover:text-slate-950 dark:text-slate-300/75 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-bottom-droplet"
                    transition={LIQUID_SPRING}
                    className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-full"
                  />
                )}
                <Icon
                  className={`relative z-10 h-[19px] w-[19px] ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-700/80 dark:text-slate-300/80'
                  }`}
                />
                <span className="relative z-10 leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>
    </nav>
  );
}
