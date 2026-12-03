import { LogOut, Plus, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatClock, getDayProgressPercent } from '../../utils/dateUtils';
import { NaviAvatar } from '../common/NaviAvatar';
import { ThemeToggle } from '../common/ThemeToggle';

interface HeaderProps {
  now: Date;
  onOpenNewTask: () => void;
}

export function Header({ now, onOpenNewTask }: HeaderProps) {
  const navigate = useNavigate();
  const isNaviThinking = useDayFlowStore((s) => s.isNaviThinking);
  const clearSessionData = useDayFlowStore((s) => s.clearSessionData);

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const dayProgress = getDayProgressPercent(now);

  const handleLogout = () => {
    logout();
    clearSessionData();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 transform-gpu border-b border-teal-900/10 bg-[#E2EFEC]/80 shadow-[inset_0_-1px_0_rgba(255,255,255,0.65)] backdrop-blur-2xl dark:border-white/10 dark:bg-black/40 dark:shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-3 transition-opacity hover:opacity-85"
        >
          <NaviAvatar size="md" thinking={isNaviThinking} />
          <div>
            <h1 className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
              DayFlow
            </h1>
            <p className="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
              {user ? user.name : 'Liquid Workspace'}
            </p>
          </div>
        </Link>

        {/* Center Minimal Live Status Pill */}
        <div className="liquid-glass-track hidden items-center gap-3 rounded-full px-4 py-1.5 md:flex">
          <span className="flex items-center gap-1.5 text-xs font-bold tabular-nums text-slate-950 dark:text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]" />
            {formatClock(now)}
          </span>
          <span className="h-3 w-px bg-slate-900/15 dark:bg-white/15" />
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/45 dark:bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${dayProgress}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-teal-700 dark:text-teal-400">
              {dayProgress}%
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Link
            to="/profile"
            title="Hồ sơ & Danh mục"
            className="glass-ghost hidden h-9 items-center gap-2 rounded-full px-3.5 text-xs font-semibold text-slate-700 hover:text-slate-950 sm:flex dark:text-slate-200 dark:hover:text-white"
          >
            <User className="h-3.5 w-3.5" />
            <span className="max-w-[96px] truncate">{user?.name || 'Hồ sơ'}</span>
          </Link>

          {/* Single-click Liquid Glass Theme Switch */}
          <ThemeToggle />

          <button
            type="button"
            onClick={onOpenNewTask}
            className="liquid-button flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Thêm việc</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="glass-ghost flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
