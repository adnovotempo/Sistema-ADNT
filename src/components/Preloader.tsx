import { LOGO_URL } from '@/lib/appPaths';
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

interface PreloaderProps {
  onComplete?: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  const [visible, setVisible] = useState(true);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    const finishTimer = window.setTimeout(() => {
      setFinishing(true);
    }, 1700);

    const removeTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 2450);

    return () => {
      window.clearTimeout(finishTimer);
      window.clearTimeout(removeTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-white overflow-hidden"
          initial={{ y: 0 }}
          animate={{ y: finishing ? "-100%" : 0 }}
          exit={{ y: "-100%" }}
          transition={{
            duration: 0.75,
            ease: [0.76, 0, 0.24, 1],
          }}
        >
          <motion.div
            className="flex flex-col items-center gap-8"
            initial={{
              opacity: 0,
              scale: 0.88,
              y: 15,
            }}
            animate={{
              opacity: finishing ? 0 : 1,
              scale: finishing ? 1.05 : 1,
              y: finishing ? -20 : 0,
            }}
            transition={{
              duration: finishing ? 0.35 : 0.7,
              ease: "easeOut",
            }}
          >
            <img
              src={LOGO_URL}
              alt="AD Novo Tempo"
              className="w-20 sm:w-24 md:w-28 h-auto object-contain"
            />

            <div className="w-28 h-[2px] bg-orange-100 overflow-hidden">
              <motion.div
                className="h-full bg-orange-500 origin-left"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: 1.55,
                  ease: [0.65, 0, 0.35, 1],
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}