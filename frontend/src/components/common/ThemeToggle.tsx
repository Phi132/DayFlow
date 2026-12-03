import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';

interface ThemeToggleProps {
  className?: string;
}

const LIQUID_THUMB_SPRING = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 30,
};

/**
 * Liquid Spring Theme Toggle (Ambient Cross-fade):
 * - Direct Zustand state toggle (zero View Transitions API overhead).
 * - Elastic Framer Motion spring thumb (`stiffness: 500, damping: 30`) with
 *   tactile water-droplet squish (`scaleX: 1.15, scaleY: 0.85`) while pressed.
 * - Cross-fading Sun/Moon icons rotating smoothly by 45 degrees.
 */
export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const theme = useDayFlowStore((s) => s.theme);
  const toggleTheme = useDayFlowStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  const [isPressed, setIsPressed] = useState(false);

  const handleClick = () => {
    setIsPressed(false);
    toggleTheme();
  };

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Chuyển đổi giao diện Sáng / Tối"
      title={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
      onClick={handleClick}
      onPointerDown={() => setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      className={`group relative flex h-9 w-[66px] cursor-pointer items-center rounded-full border border-teal-900/15 bg-teal-950/[0.07] p-1 shadow-[inset_0_1px_2px_rgba(15,76,70,0.1),inset_0_-1px_0_rgba(255,255,255,0.65)] backdrop-blur-md focus:outline-none dark:border-white/15 dark:bg-black/45 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.55),inset_0_-1px_0_rgba(255,255,255,0.08)] ${className}`}
    >
      {/* Subtle Ambient Track Icons (Left: Sun, Right: Moon) */}
      <span className="pointer-events-none flex w-full items-center justify-between px-1.5">
        <Sun
          className={`h-3.5 w-3.5 transition-opacity duration-200 ${
            isDark ? 'text-slate-400/60 opacity-70' : 'opacity-0'
          }`}
        />
        <Moon
          className={`h-3.5 w-3.5 transition-opacity duration-200 ${
            isDark ? 'opacity-0' : 'text-teal-900/45 opacity-75'
          }`}
        />
      </span>

      {/* Liquid Spring & Squish Droplet Thumb */}
      <motion.div
        initial={false}
        animate={{
          x: isDark ? 29 : 0,
          scaleX: isPressed ? 1.15 : 1,
          scaleY: isPressed ? 0.85 : 1,
        }}
        whileTap={{ scaleX: 1.15, scaleY: 0.85 }}
        transition={LIQUID_THUMB_SPRING}
        style={{ willChange: 'transform' }}
        className="pointer-events-none absolute left-1 flex h-7 w-7 transform-gpu items-center justify-center rounded-full border border-teal-900/15 bg-[#FBFEFD] shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_3px_10px_rgba(15,76,70,0.2)] dark:border-white/25 dark:bg-[#0D2B2F] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_3px_12px_rgba(0,0,0,0.6)]"
      >
        {/* Moon Icon — Rotates 45deg & Cross-fades */}
        <motion.span
          initial={false}
          animate={{
            opacity: isDark ? 1 : 0,
            rotate: isDark ? 0 : -45,
            scale: isDark ? 1 : 0.6,
          }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="absolute flex items-center justify-center text-teal-300"
        >
          <Moon className="h-3.5 w-3.5 fill-teal-300/25" />
        </motion.span>

        {/* Sun Icon — Rotates 45deg & Cross-fades */}
        <motion.span
          initial={false}
          animate={{
            opacity: isDark ? 0 : 1,
            rotate: isDark ? 45 : 0,
            scale: isDark ? 0.6 : 1,
          }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="absolute flex items-center justify-center text-amber-500"
        >
          <Sun className="h-3.5 w-3.5 fill-amber-400/30" />
        </motion.span>
      </motion.div>
    </motion.button>
  );
}
