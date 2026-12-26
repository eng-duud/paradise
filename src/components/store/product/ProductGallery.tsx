import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag, ZoomIn } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { apiUrl } from '../../../lib/api';

const SWIPE_THRESHOLD_PX = 40;

export interface GalleryImageItem {
  id: string;
  url: string;
  altAr?: string | null;
}

interface ProductGalleryProps {
  productNameAr: string;
  images: GalleryImageItem[];
  selectedIndex: number;
  slideDirection: 1 | -1;
  discountPercent: number;
  isOutOfStock: boolean;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenLightbox: () => void;
}

export function ProductGallery({
  productNameAr,
  images,
  selectedIndex,
  slideDirection,
  discountPercent,
  isOutOfStock,
  onSelect,
  onPrev,
  onNext,
  onOpenLightbox,
}: ProductGalleryProps) {
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);
  const isFirstSyncRef = useRef(true);

  const totalImages = images.length;
  const currentImage = images[selectedIndex] ?? images[0];

  // Keep active vertical thumbnail visible inside its own rail without scrolling the page
  useEffect(() => {
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      return;
    }
    const thumb = thumbRefs.current[selectedIndex];
    const container = thumb?.parentElement;
    if (!thumb || !container) return;
    const thumbRect = thumb.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    if (thumbRect.top < containerRect.top || thumbRect.bottom > containerRect.bottom) {
      const offset =
        thumbRect.top - containerRect.top - (containerRect.height - thumbRect.height) / 2;
      container.scrollBy({ top: offset, behavior: 'smooth' });
    }
  }, [selectedIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (totalImages <= 1) return;
    if ((e.target as HTMLElement).closest('button[data-gallery-control="true"]')) return;
    pointerStartXRef.current = e.clientX;
    didSwipeRef.current = false;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null) return;
    const deltaX = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      didSwipeRef.current = true;
      if (deltaX > 0) onNext();
      else onPrev();
    }
  };

  const handleStageClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (currentImage) onOpenLightbox();
  };

  return (
    <div className="flex items-stretch gap-2.5 lg:gap-3">
      {/* Desktop Vertical Thumbnail Rail (start side = right in RTL) */}
      {totalImages > 1 && (
        <div
          className="hidden lg:flex flex-col gap-2 w-16 max-h-[420px] overflow-y-auto shrink-0 pl-0.5 [scrollbar-width:thin]"
          aria-label="صور المنتج المصغرة"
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
                aria-label={img.altAr || `صورة ${idx + 1} للمنتج`}
                aria-current={active ? 'true' : undefined}
                className={`shrink-0 h-16 w-16 overflow-hidden rounded-xl border-2 cursor-pointer transition-all bg-sand-light ${
                  active
                    ? 'border-olive ring-2 ring-olive/20 opacity-100 shadow-xs'
                    : 'border-white/75 opacity-70 hover:opacity-100 hover:border-olive/50'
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

      {/* Main Compact Studio Image Stage */}
      <div
        className={`group relative flex-1 h-[245px] sm:h-[300px] lg:h-[420px] overflow-hidden rounded-2xl sm:rounded-[1.5rem] bg-sand-light/85 border border-white/80 shadow-card select-none touch-pan-y ${
          currentImage ? 'cursor-zoom-in' : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStartXRef.current = null;
        }}
        onClick={handleStageClick}
      >
        {currentImage ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.img
              key={currentImage.id}
              src={apiUrl(currentImage.url)}
              alt={currentImage.altAr || productNameAr}
              width={800}
              height={800}
              fetchPriority="high"
              decoding="async"
              initial={{ opacity: 0, x: slideDirection * -16, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: slideDirection * 16, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              draggable={false}
              className={`h-full w-full object-contain p-2 sm:p-3 ${
                isOutOfStock ? 'opacity-75 grayscale-[15%]' : ''
              }`}
            />
          </AnimatePresence>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-olive/35">
            <ShoppingBag className="h-14 w-14" />
          </div>
        )}

        {/* Top-right Badges (Discount + Image Counter) */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 flex items-center gap-1.5">
          {discountPercent > 0 && (
            <span
              dir="ltr"
              className="rounded-full bg-sun px-2.5 py-0.5 text-[11px] font-extrabold text-ink-deep shadow-xs tabular-nums"
            >
              -{discountPercent}%
            </span>
          )}
          {totalImages > 1 && (
            <span
              dir="ltr"
              className="rounded-full bg-olive-deep/80 px-2.5 py-0.5 text-[11px] font-bold text-sand-white backdrop-blur-sm tabular-nums"
            >
              {selectedIndex + 1} / {totalImages}
            </span>
          )}
        </div>

        {/* Top-left Zoom Button */}
        {currentImage && (
          <button
            type="button"
            data-gallery-control="true"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLightbox();
            }}
            aria-label="تكبير الصورة"
            title="تكبير الصورة"
            className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-20 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-sand-white/92 text-olive-deep backdrop-blur-md shadow-xs hover:bg-sun hover:text-ink-deep cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        )}

        {/* RTL-aware Prev / Next Controls */}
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
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-sand-white/90 text-olive-deep backdrop-blur-md shadow-xs hover:bg-olive hover:text-sand-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              data-gallery-control="true"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              aria-label="الصورة التالية"
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-sand-white/90 text-olive-deep backdrop-blur-md shadow-xs hover:bg-olive hover:text-sand-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}

        {/* Overlay Dot Indicators on Mobile / Tablet (zero extra vertical space) */}
        {totalImages > 1 && (
          <div className="absolute inset-x-0 bottom-2.5 z-20 flex lg:hidden items-center justify-center gap-1.5">
            {images.map((img, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={img.id}
                  type="button"
                  data-gallery-control="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(idx);
                  }}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className={`h-2 rounded-full transition-all cursor-pointer shadow-xs ${
                    active ? 'w-5 bg-olive' : 'w-2 bg-olive/30 hover:bg-olive/55'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
