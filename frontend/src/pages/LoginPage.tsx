import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { LayoutGroup, motion } from 'framer-motion';
import { useAuthStore } from '../store/useAuthStore';
import { NaviAvatar } from '../components/common/NaviAvatar';
import { AuroraBackground } from '../components/common/AuroraBackground';
import { ThemeToggle } from '../components/common/ThemeToggle';

const LIQUID_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

export function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('demo@dayflow.app');
  const [password, setPassword] = useState('dayflow123');

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok =
      mode === 'login'
        ? await login(email, password)
        : await register(name, email, password);

    if (ok) {
      navigate('/', { replace: true });
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    clearError();
    setMode(nextMode);
    if (nextMode === 'login') {
      setEmail('demo@dayflow.app');
      setPassword('dayflow123');
    } else {
      setName('');
      setEmail('');
      setPassword('');
    }
  };

  return (
    <div className="soft-gradient-bg relative flex min-h-screen items-center justify-center px-4 py-10 text-slate-900 transition-colors dark:text-slate-100">
      <AuroraBackground />

      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 grid w-full max-w-4xl gap-6 lg:grid-cols-12">
        {/* Left Feature Glass Panel */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="glass-panel hidden flex-col justify-between p-8 lg:col-span-6 lg:flex"
        >
          <div>
            <div className="flex items-center gap-3">
              <NaviAvatar size="lg" />
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight">
                  DayFlow
                </h1>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Liquid Glass Schedule Workspace
                </p>
              </div>
            </div>

            <h2 className="font-display mt-8 text-2xl leading-snug font-extrabold text-slate-900 dark:text-white">
              Lịch trình tinh gọn trong không gian kính lỏng hiện đại.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Trải nghiệm quản lý thời gian mượt mà lấy cảm hứng từ visionOS: lịch lặp bảo toàn lịch sử, biểu mẫu nhập liệu động và AI Navi hỗ trợ đúng lúc bạn cần.
            </p>
          </div>

          <div className="mt-8 space-y-2.5">
            {[
              {
                title: 'Lịch lặp bảo toàn lịch sử',
                desc: 'Chỉnh sửa tuần này & các tuần sau mà không làm sai lệch dữ liệu quá khứ.',
              },
              {
                title: 'Manual-First, AI-Copilot',
                desc: 'Chủ động nhập theo Blueprint hoặc nhờ Navi điền tự động chỉ bằng 1 chạm.',
              },
              {
                title: 'Liquid Glass Aesthetics',
                desc: 'Tối giản, trong trẻo, chuyển động giọt nước mượt mà ở 60FPS.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="glass-card flex items-start gap-3 p-3.5"
              >
                <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Auth Form Glass Panel */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.05 }}
          className="glass-panel p-6 sm:p-8 lg:col-span-6"
        >
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <NaviAvatar size="md" />
            <div>
              <h1 className="font-display text-xl font-extrabold">DayFlow</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Liquid Glass Workspace
              </p>
            </div>
          </div>

          <LayoutGroup id="auth-mode-tabs">
            <div className="liquid-glass-track mb-6 grid grid-cols-2 rounded-full p-1">
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchMode(tab)}
                    className={`relative rounded-full py-2 text-xs font-bold transition-opacity focus:outline-none ${
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-600 opacity-75 hover:opacity-100 dark:text-slate-300'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="authTabDroplet"
                        transition={LIQUID_SPRING}
                        className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-full"
                      />
                    )}
                    <span className="relative z-10">
                      {tab === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                    </span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tên hiển thị
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Minh Anh"
                    className="glass-input w-full rounded-[14px] py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="glass-input w-full rounded-[14px] py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="glass-input w-full rounded-[14px] py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-[14px] border border-rose-400/50 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-700 backdrop-blur-md dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="liquid-button flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang xử lý...</span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản mới'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {mode === 'login' && (
            <div className="glass-card mt-5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Tài khoản Demo (Lịch 7 ngày)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('demo@dayflow.app');
                    setPassword('dayflow123');
                  }}
                  className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                >
                  Điền nhanh
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <code className="font-semibold text-slate-900 dark:text-slate-100">
                  demo@dayflow.app
                </code>{' '}
                /{' '}
                <code className="font-semibold text-slate-900 dark:text-slate-100">
                  dayflow123
                </code>
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
