import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Download,
  ExternalLink,
  FileText,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
} from 'lucide-react';

function base64DataUrlToBlobUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:application/pdf')) {
    return null;
  }
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function normalizeViewerItem(item) {
  if (!item) return null;
  if (typeof item === 'string') {
    const isPdf = /^data:application\/pdf/i.test(item) || /\.pdf(\?|$)/i.test(item);
    return {
      url: item,
      name: isPdf ? 'ملف-طبي.pdf' : 'صورة.jpg',
      isPdf,
      size: 0,
    };
  }
  const url = item.dataUrl || item.url || item.downloadUrl || item.src || '';
  if (!url) return null;
  const type = String(item.type || item.mimeType || '');
  const isPdf =
    type.toLowerCase().includes('pdf') ||
    /^data:application\/pdf/i.test(url) ||
    /\.pdf(\?|$)/i.test(url) ||
    /\.pdf$/i.test(String(item.name || ''));
  return {
    url,
    name: String(item.name || item.fileName || (isPdf ? 'ملف-طبي.pdf' : 'صورة-طبية.jpg')),
    isPdf,
    size: Number(item.size || 0),
  };
}

export function triggerAttachmentDownload(att) {
  if (!att?.url) return;
  try {
    const a = document.createElement('a');
    a.href = att.url;
    a.download = att.name || (att.isPdf ? 'medical-file.pdf' : 'medical-image.jpg');
    a.rel = 'noopener noreferrer';
    if (/^https?:\/\//i.test(att.url)) a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.open(att.url, '_blank', 'noopener,noreferrer');
  }
}

export default function InteractiveLightbox({ item, onClose }) {
  const viewerItem = useMemo(() => normalizeViewerItem(item), [item]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const viewportRef = useRef(null);

  // Convert base64 PDF data URLs to a Blob URL so Chromium/Safari render scrollable inline PDFs reliably
  const pdfBlobUrl = useMemo(() => {
    if (!viewerItem?.isPdf) return null;
    return base64DataUrlToBlobUrl(viewerItem.url);
  }, [viewerItem?.isPdf, viewerItem?.url]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        try { URL.revokeObjectURL(pdfBlobUrl); } catch {}
      }
    };
  }, [pdfBlobUrl]);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setDragging(false);
    if (!viewerItem) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerItem, onClose]);

  // Non-passive wheel listener for smooth 50%–500% mouse wheel zoom (with or without Ctrl)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !viewerItem || viewerItem.isPdf) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoom((prev) => {
        const next = Math.min(5, Math.max(0.5, Number((prev + delta).toFixed(2))));
        if (next <= 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [viewerItem]);

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  const handlePointerDown = (e) => {
    if (!viewerItem || viewerItem.isPdf) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (zoom <= 1) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    e.preventDefault();
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const stopDragging = () => setDragging(false);

  const pdfSrc = pdfBlobUrl || viewerItem?.url || '';

  return (
    <AnimatePresence>
      {viewerItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-md flex flex-col p-3 sm:p-4 select-none"
          onClick={onClose}
          dir="rtl"
        >
          {/* Toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/15 max-w-6xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-white font-bold text-sm truncate max-w-[200px] sm:max-w-xs">{viewerItem.name}</p>
              <p className="text-[11px] text-white/60">
                {viewerItem.isPdf
                  ? 'مستند PDF — مرّر للتصفح أو اضغط تحميل'
                  : 'استخدم عجلة الماوس للتكبير (50%–500%) واسحب للصورة عند التكبير'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {!viewerItem.isPdf && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => {
                        const next = Math.max(0.5, Number((z - 0.25).toFixed(2)));
                        if (next <= 1) setPan({ x: 0, y: 0 });
                        return next;
                      })
                    }
                    className="p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition-colors"
                    title="تصغير"
                    aria-label="تصغير"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono text-white hover:bg-white/20 transition-colors min-w-[58px]"
                    title="إعادة ضبط 100%"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(5, Number((z + 0.25).toFixed(2))))}
                    className="p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition-colors"
                    title="تكبير"
                    aria-label="تكبير"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] font-bold text-white/90 hover:bg-white/20 transition-colors"
                    title="إعادة الضبط إلى 100%"
                  >
                    100%
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                    className="p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition-colors"
                    title="تدوير يساراً"
                    aria-label="تدوير يساراً"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition-colors"
                    title="تدوير يميناً"
                    aria-label="تدوير يميناً"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => triggerAttachmentDownload(viewerItem)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:brightness-110 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>تحميل</span>
              </button>
              <a
                href={pdfSrc || viewerItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition-colors"
                title="فتح في نافذة جديدة"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 text-white hover:bg-red-500/30 hover:text-red-200 transition-colors"
                title="إغلاق"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Interactive Viewport */}
          <div
            ref={viewportRef}
            className={`flex-1 flex items-center justify-center overflow-hidden relative py-3 ${
              !viewerItem.isPdf && zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
            }`}
            onClick={onClose}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
            onPointerLeave={stopDragging}
          >
            {viewerItem.isPdf ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-5xl h-[82vh] rounded-2xl overflow-hidden border border-white/20 bg-white flex flex-col shadow-2xl"
              >
                {pdfSrc ? (
                  <iframe
                    src={pdfSrc}
                    title={viewerItem.name}
                    className="w-full h-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-slate-900 text-white">
                    <FileText className="w-16 h-16 text-amber-400" />
                    <p className="font-bold">{viewerItem.name}</p>
                    <button
                      type="button"
                      onClick={() => triggerAttachmentDownload(viewerItem)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm"
                    >
                      <Download className="w-4 h-4" />
                      تحميل ملف PDF
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={handlePointerDown}
                onDoubleClick={() => {
                  if (zoom > 1) {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  } else {
                    setZoom(2);
                  }
                }}
                className="max-w-full max-h-full flex items-center justify-center touch-none"
              >
                <img
                  src={viewerItem.url}
                  alt={viewerItem.name}
                  draggable={false}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center',
                    transition: dragging ? 'none' : 'transform 140ms ease-out',
                  }}
                  className="max-w-[92vw] max-h-[82vh] object-contain rounded-xl border border-white/20 shadow-2xl bg-black pointer-events-none select-none"
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
