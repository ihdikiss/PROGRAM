interface MofitLogoProps {
  variant?: 'light' | 'dark';
  size?: 'md' | 'lg';
  className?: string;
}

/**
 * Crisp geometric MOFIT brand mark inspired by the attached concentric-ring logo.
 * Pairs sharp black/white lettering with an electric neon-green pulse ring "o".
 */
export default function MofitLogo({
  variant = 'light',
  size = 'md',
  className = '',
}: MofitLogoProps) {
  const isDark = variant === 'dark';
  const isLarge = size === 'lg';

  const textColor = isDark ? 'text-white' : 'text-slate-950';
  const ringOuterStroke = isDark ? '#ffffff' : '#020617';
  const ringNeonStroke = isDark ? '#39ff14' : '#22c55e';
  const ringInnerStroke = isDark ? '#020617' : '#0f172a';
  const glowFilter = isDark
    ? 'drop-shadow(0 0 8px rgba(57, 255, 20, 0.72))'
    : 'drop-shadow(0 0 6px rgba(34, 197, 94, 0.45))';

  const fontSizeClass = isLarge
    ? 'text-[2.75rem] sm:text-[3.15rem]'
    : 'text-[1.6rem] sm:text-[2.25rem]';
  const ringSizeClass = isLarge
    ? 'h-[2.35rem] w-[2.35rem] sm:h-[2.65rem] sm:w-[2.65rem]'
    : 'h-[1.35rem] w-[1.35rem] sm:h-[1.9rem] sm:w-[1.9rem]';

  return (
    <span
      dir="ltr"
      aria-label="MOFIT"
      className={`font-display inline-flex select-none items-center gap-[0.06em] font-black leading-none tracking-[-0.04em] ${fontSizeClass} ${textColor} ${className}`}
    >
      <span>m</span>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 translate-y-[0.04em] transition-transform duration-300 group-hover:scale-105 ${ringSizeClass}`}
        style={{ filter: glowFilter }}
      >
        {/* Outer bold black/white structural ring */}
        <circle cx="20" cy="20" r="16.5" stroke={ringOuterStroke} strokeWidth="5.2" />
        {/* Electric neon-green active ring */}
        <circle cx="20" cy="20" r="11.5" stroke={ringNeonStroke} strokeWidth="3.6" />
        {/* Inner crisp contrast ring */}
        <circle
          cx="20"
          cy="20"
          r="7.4"
          stroke={ringInnerStroke}
          strokeWidth={isDark ? '2.2' : '2.4'}
          strokeOpacity={isDark ? '0.9' : '0.85'}
        />
      </svg>
      <span>fit</span>
    </span>
  );
}
