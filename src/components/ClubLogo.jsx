import { useState } from 'react';

export default function ClubLogo({
  sizeClass = 'w-10 h-10',
  textClass = 'text-sm',
  animated = false,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  const wrapperAnimation = animated
    ? 'animate-jps-float animate-jps-gold-ring jps-shine-overlay'
    : '';

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-extrabold tracking-tight shadow-sm ${sizeClass} ${wrapperAnimation} ${className}`}
    >
      {!imgError ? (
        <img
          src="/club-logo.png"
          alt="Jateswar Pragati Sangha Logo"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className={textClass}>JPS</span>
      )}
    </div>
  );
}
