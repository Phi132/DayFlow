import { Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';

interface NaviAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  thinking?: boolean;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 rounded-[10px]',
  md: 'w-9 h-9 rounded-[12px]',
  lg: 'w-11 h-11 rounded-[14px]',
};

const ICON_MAP = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
};

export function NaviAvatar({ size = 'md', thinking = false }: NaviAvatarProps) {
  return (
    <motion.div
      animate={
        thinking
          ? { scale: [1, 1.06, 1], rotate: [0, 8, -8, 0] }
          : { scale: 1, rotate: 0 }
      }
      transition={
        thinking
          ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 360, damping: 26 }
      }
      className={`${SIZE_MAP[size]} liquid-button relative flex shrink-0 items-center justify-center`}
    >
      <Sparkles className={`${ICON_MAP[size]} text-teal-600 dark:text-teal-400`} />
      {thinking && (
        <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
      )}
    </motion.div>
  );
}
