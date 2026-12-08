import { useEffect } from 'react';
import { X, ZoomIn } from 'lucide-react';

interface ImageModalProps {
  src: string | null;
  onClose: () => void;
}

export function ImageModal({ src, onClose }: ImageModalProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Visualizador de imagem da questão"
    >
      <div
        className="relative flex max-h-[92vh] max-w-[95vw] flex-col items-center rounded-2xl border border-neutral-200 bg-white p-3 shadow-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex w-full items-center justify-between gap-4 border-b border-neutral-200 pb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
            <ZoomIn className="h-4 w-4 text-black" />
            Figura ampliada da questão
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition hover:bg-neutral-200"
            aria-label="Fechar imagem"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-auto">
          <img
            src={src}
            alt="Figura ampliada da questão"
            className="max-h-[78vh] w-auto min-w-[200px] max-w-full rounded object-contain"
          />
        </div>
      </div>
    </div>
  );
}
