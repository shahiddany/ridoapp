'use client';

import React from 'react';

interface BlueVerifiedBadgeProps {
  verified?: boolean;
  showText?: boolean;
  label?: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Instagram / Facebook style scalloped blue verified star seal.
 * Strictly renders ONLY when `verified === true` (partner has an approved, active Featured package).
 */
export function BlueVerifiedBadge({
  verified,
  showText = true,
  label = 'Verified',
  size = 15,
  className,
  style,
}: BlueVerifiedBadgeProps) {
  if (!verified) return null;

  return (
    <span
      className={className}
      title="Verified Featured Partner"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: showText ? 4 : 0,
        padding: showText ? '2px 8px 2px 6px' : 0,
        borderRadius: 999,
        background: showText ? '#EFF6FF' : 'transparent',
        border: showText ? '1px solid #BFDBFE' : 'none',
        color: '#1877F2',
        fontSize: Math.max(10.5, size - 3.5),
        fontWeight: 800,
        lineHeight: 1.1,
        letterSpacing: '0.01em',
        verticalAlign: 'middle',
        flexShrink: 0,
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Verified Badge"
        style={{ flexShrink: 0, display: 'block' }}
      >
        <path
          d="M12 1.8L14.42 3.45L17.34 3.19L18.59 5.84L21.37 6.82L21.35 9.75L23.16 12.06L21.66 14.58L22.14 17.47L19.58 18.92L18.81 21.75L15.88 21.96L13.71 23.94L11.08 22.64L8.24 23.34L6.6 20.89L3.73 20.34L3.31 17.44L1.18 15.42L2.27 12.69L1.36 9.9L3.81 8.27L4.38 5.4L7.28 4.98L9.3 2.84L12 1.8Z"
          fill="#1877F2"
        />
        <path
          d="M8.5 12.3L10.8 14.6L15.8 9.6"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && <span>{label}</span>}
    </span>
  );
}

