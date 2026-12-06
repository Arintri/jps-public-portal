import { forwardRef, useEffect, useRef, useState } from 'react';
import ClubLogo from '../ClubLogo';

/**
 * Fixed 800px navy-and-gold branded card wrapper for crisp 2.5x WhatsApp PNG export.
 */
export const BrandedShareCard = forwardRef(function BrandedShareCard(
  {
    badgeLabel = 'OFFICIAL ACCOUNTS',
    title = 'Accounts & Collection Summary',
    subtitle = '',
    generatedLabel = '',
    children,
  },
  ref
) {
  const timestampText =
    generatedLabel ||
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div
      ref={ref}
      style={{
        width: '800px',
        backgroundColor: '#ffffff',
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        boxSizing: 'border-box',
      }}
      className="border-2 border-slate-900 rounded-2xl overflow-hidden text-slate-900 shadow-xl"
    >
      {/* Navy & Gold Header */}
      <div
        style={{
          background:
            'linear-gradient(135deg, #0b132b 0%, #1c2541 55%, #0f172a 100%)',
        }}
        className="px-7 py-5 text-white border-b-4 border-amber-400 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4 min-w-0">
          <ClubLogo
            sizeClass="w-16 h-16"
            textClass="text-lg"
            className="ring-2 ring-amber-400 shadow-md"
          />
          <div className="min-w-0">
            <h2 className="text-2xl font-black tracking-wide text-white leading-tight">
              JATESWAR PRAGATI SANGHA
            </h2>
            <p className="text-xs font-bold text-amber-300 mt-1">
              Estd. 1952 • Regd. No. S/IL/6804 of 2001-2002
            </p>
            <p className="text-[11px] font-medium text-slate-300 mt-0.5">
              P.O. Jateswar, Dist. Alipurduar, West Bengal
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 space-y-1">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black tracking-wider uppercase">
            {badgeLabel}
          </span>
          <div className="text-sm font-extrabold text-white">{title}</div>
          {subtitle && (
            <div className="text-[11px] font-semibold text-amber-200">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 space-y-5 bg-white">{children}</div>

      {/* Subtle Official Footer */}
      <div className="px-7 py-3 bg-slate-900 text-slate-300 flex items-center justify-between text-[11px] font-semibold border-t border-amber-400/60">
        <span className="text-amber-300 font-bold">
          Official Digital Accounts • Jateswar Pragati Sangha
        </span>
        <span>Generated: {timestampText}</span>
      </div>
    </div>
  );
});

/**
 * Scales an 800px fixed-width card smoothly to fit mobile or modal viewports
 * while keeping the underlying DOM node unscaled during html-to-image capture.
 */
export function ScaledCardPreview({ cardWidth = 800, children, cardRef }) {
  const wrapperRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [cardHeight, setCardHeight] = useState(540);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const update = () => {
      const avail = wrapper.clientWidth;
      const nextScale = avail > 0 ? Math.min(1, avail / cardWidth) : 1;
      setScale(nextScale);
      const node = cardRef?.current;
      if (node && node.offsetHeight > 0) {
        setCardHeight(node.offsetHeight);
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrapper);
    if (cardRef?.current) observer.observe(cardRef.current);

    return () => observer.disconnect();
  }, [cardWidth, cardRef, children]);

  return (
    <div ref={wrapperRef} className="w-full overflow-hidden">
      <div
        className="mx-auto"
        style={{
          width: `${cardWidth * scale}px`,
          height: `${cardHeight * scale}px`,
          position: 'relative',
        }}
      >
        <div
          style={{
            width: `${cardWidth}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
