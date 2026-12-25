import { useEffect, useRef, useState } from 'react';
import { Share2, Copy, Check, MessageCircle, Send } from 'lucide-react';
import { toast } from 'sonner';

interface ProductShareButtonProps {
  title: string;
  text: string;
  url?: string;
}

export function ProductShareButton({ title, text, url }: ProductShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : '');

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleTrigger = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        // Fallback to popover menu if Web Share fails
      }
    }
    setOpen((v) => !v);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('تم نسخ رابط المنتج');
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1200);
    } catch {
      toast.error('تعذّر نسخ الرابط');
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${text}\n${shareUrl}`);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => void handleTrigger()}
        aria-label="مشاركة المنتج"
        aria-expanded={open}
        title="مشاركة المنتج"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-sand-white border border-olive/18 text-olive-deep shadow-xs hover:border-olive hover:bg-sun hover:text-ink-deep cursor-pointer transition-all"
      >
        <Share2 className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="خيارات مشاركة المنتج"
          className="absolute left-0 top-12 z-30 w-44 rounded-2xl border border-olive/15 bg-sand-white p-1.5 shadow-float"
        >
          <a
            role="menuitem"
            href={`https://wa.me/?text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep hover:bg-emerald-50"
          >
            <MessageCircle className="h-4 w-4 text-emerald-700 shrink-0" />
            واتساب
          </a>
          <a
            role="menuitem"
            href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep hover:bg-sky-50"
          >
            <Send className="h-4 w-4 text-sky-600 shrink-0" />
            تيليجرام
          </a>
          <a
            role="menuitem"
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep hover:bg-sand-light"
          >
            <span className="flex h-4 w-4 items-center justify-center font-latin font-extrabold text-sm shrink-0">
              𝕏
            </span>
            إكس (X)
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopy()}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep hover:bg-sun-soft cursor-pointer"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-700 shrink-0" />
            ) : (
              <Copy className="h-4 w-4 text-olive shrink-0" />
            )}
            {copied ? 'تم النسخ' : 'نسخ الرابط'}
          </button>
        </div>
      )}
    </div>
  );
}
