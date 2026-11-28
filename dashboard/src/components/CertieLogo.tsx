import React from 'react';

interface CertieLogoProps {
  size?: number;
  showText?: boolean;
  subtitle?: string;
  lightText?: boolean;
}

export const CertieLogo: React.FC<CertieLogoProps> = ({
  size = 36,
  showText = true,
  subtitle,
  lightText = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Certie Logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id="certieDashBadge"
            x1="6"
            y1="6"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient
            id="certieDashBorder"
            x1="16"
            y1="12"
            x2="48"
            y2="52"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#certieDashBadge)" />
        <path
          d="M32 13L47 18.5V31C47 41.2 40.4 49.4 32 52.5C23.6 49.4 17 41.2 17 31V18.5L32 13Z"
          fill="#F0F9FF"
          stroke="url(#certieDashBorder)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M24.5 32.5L29.8 37.8L40.5 26.5"
          stroke="#1D4ED8"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <div className="leading-tight">
          <div
            className={`font-bold tracking-tight text-lg ${
              lightText ? 'text-white' : 'text-slate-900'
            }`}
          >
            Certie
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium tracking-wide ${
                lightText ? 'text-cyan-300' : 'text-slate-500'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
