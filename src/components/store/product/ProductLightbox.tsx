import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { apiUrl } from '../../../lib/api';
import type { GalleryImageItem } from './ProductGallery';

const SWIPE_THRESHOLD_PX = 40;

interface ProductLightboxProps {
  isOpen: boolean;
  productNameAr: string;
  images: GalleryImageItem[];
  selectedIndex: number;
  slideDirection: 1 | -1;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function ProductLightbox({
  isOpen,
  productNameAr,
  images,
  selectedIndex,
  slideDirection,
  onSelect,
  onPrev,
  onNext,
  onClose,
}: ProductLightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pointerStartXRef = useRef<number | null>(null);

  const totalImages = images.length;
  const currentImage = images[selectedIndex] ?? images[0];

  // Lock body scroll, manage focus, and bind RTL keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, onNext, onPrev]);

  useEffect(() => {
    if (!isOpen) return;
    const thumb = thumbRefs.current[selectedIndex];
    const container = thumb?.parentElement;
    if (!thumb || !container) return;
    const thumbRect = thumb.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    if (thumbRect.left < containerRect.left || thumbRect.right > containerRect.right) {
      const offset =
        thumbRect.left - containerRect.left - (containerRect.width - thumbRect.width) / 2;
      container.scrollBy({ left: offset, behavior: 'smooth' });
    }
  }, [isOpen, selectedIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (totalImages <= 1) return;
    if ((e.target as HTMLElement).closest('button[data-gallery-control="true"]')) return;
    pointerStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null) return;
    const deltaX = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      if (deltaX > 0) onNext();
      else onPrev();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && currentImage && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`معرض صور ${productNameAr}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-ink-deep/94 backdrop-blur-md"
          onClick={onClose}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4 text-sand-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 min-w-0">
              {totalImages > 1 && (
                <span
                  dir="ltr"
                  className="shrink-0 rounded-full bg-sand-white/15 px-3 py-1 text-xs font-bold text-sun tabular-nums"
                >
                  {selectedIndex + 1} / {totalImages}
                </span>
              )}
              <span className="truncate text-sm font-semibold text-sand-light">
                {currentImage.altAr || productNameAr}
              </span>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعرض"
              className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-sand-white/15 text-sand-white hover:bg-sun hover:text-ink-deep cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Stage */}
          <div
            className="relative flex-1 flex items-center justify-center px-3 sm:px-16 pb-4 min-h-0 touch-pan-y select-none"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              pointerStartXRef.current = null;
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={currentImage.id}
                src={apiUrl(currentImage.url)}
                alt={currentImage.altAr || productNameAr}
                initial={{ opacity: 0, scale: 0.96, x: slideDirection * -24 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.96, x: slideDirection * 24 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                draggable={false}
                onClick={(e) => e.stopPropagation()}
                className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
              />
            </AnimatePresence>

            {totalImages > 1 && (
              <>
                <button
                  type="button"
                  data-gallery-control="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrev();
                  }}
                  aria-label="الصورة السابقة"
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-sand-white/18 text-sand-white backdrop-blur-md hover:bg-sun hover:text-ink-deep cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  data-gallery-control="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNext();
                  }}
                  aria-label="الصورة التالية"
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-sand-white/18 text-sand-white backdrop-blur-md hover:bg-sun hover:text-ink-deep cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              </>
            )}
          </div>

          {/* Bottom Thumbnail Strip */}
          {totalImages > 1 && (
            <div
              className="flex items-center justify-center gap-2 overflow-x-auto px-4 pb-5 pt-2"
              onClick={(e) => e.stopPropagation()}
            >
              {images.map((img, idx) => {
                const active = idx === selectedIndex;
                return (
                  <button
                    key={img.id}
                    ref={(el) => {
                      thumbRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => onSelect(idx)}
                    aria-label={`عرض الصورة ${idx + 1}`}
                    className={`shrink-0 h-14 w-14 sm:h-16 sm:w-16 overflow-hidden rounded-xl border-2 cursor-pointer transition-all ${
                      active
                        ? 'border-sun ring-2 ring-sun/40 opacity-100'
                        : 'border-transparent opacity-55 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={apiUrl(img.url)}
                      alt={img.altAr || productNameAr}
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
