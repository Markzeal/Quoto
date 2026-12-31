import React, { useId } from 'react';

interface QuotoLogoProps {
  size?: number;
  className?: string;
  'aria-hidden'?: boolean;
  title?: string;
}

export const QuotoLogo: React.FC<QuotoLogoProps> = ({
  size = 36,
  className,
  'aria-hidden': ariaHidden = true,
  title,
}) => {
  const rawId = useId();
  const gradId = `quoto-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden={title ? undefined : ariaHidden}
      role={title ? 'img' : undefined}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient
          id={gradId}
          x1="10"
          y1="10"
          x2="54"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0B1117" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke={`url(#${gradId})`}
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <circle
        cx="31"
        cy="30"
        r="14"
        stroke={`url(#${gradId})`}
        strokeWidth="5.5"
      />
      <path
        d="M38 37L48 47"
        stroke={`url(#${gradId})`}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );
};
