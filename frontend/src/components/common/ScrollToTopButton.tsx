import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Floating Liquid Glass Scroll-to-Top Button:
 * - Appears smoothly once the user scrolls past 280px.
 * - Uses passive scroll listener to keep mobile scrolling at 60–120 FPS.
 * - Positioned on bottom-left on mobile (balanced opposite FloatingNavi above the iPhone dock)
 *   and next to FloatingNavi on desktop.
 */
export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const shouldShow = window.scrollY > 280;
      setVisible((prev) => (prev === shouldShow ? prev : shouldShow));
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="scroll-to-top-btn"
          type="button"
          onClick={handleScrollTop}
          aria-label="Cuộn lên đầu trang"
          title="Lên đầu trang"
          initial={{ opacity: 0, scale: 0.75, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.75, y: 12 }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          style={{
            backdropFilter: 'blur(24px) saturate(150%)',
            WebkitBackdropFilter: 'blur(24px) saturate(150%)',
          }}
          className="fixed bottom-[94px] left-4 z-40 flex h-11 w-11 transform-gpu items-center justify-center rounded-full border border-teal-900/15 bg-[#EAF3F1]/85 text-teal-800 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_10px_24px_-6px_rgba(15,76,70,0.22)] backdrop-blur-xl lg:right-[88px] lg:bottom-7 lg:left-auto dark:border-white/15 dark:bg-[#07131E]/80 dark:text-teal-300 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_12px_28px_-6px_rgba(0,0,0,0.72)]"
        >
          <ArrowUp className="h-4.5 w-4.5 stroke-[2.4]" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
