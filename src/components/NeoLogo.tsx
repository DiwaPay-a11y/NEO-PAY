import React from 'react';

interface NeoLogoProps {
  className?: string;
}

export function NeoLogo({ className = '' }: NeoLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center bg-black px-8 py-5 select-none ${className}`}
      aria-label="NEO"
    >
      <svg
        width="136"
        height="46"
        viewBox="0 0 136 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="NEO wordmark"
      >
        {/* N: detached lower-left stem + diagonal + right stem */}
        <line
          x1="8"
          y1="26"
          x2="8"
          y2="39"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        <polyline
          points="8,7 39,38 39,7"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />

        {/* E: three clean horizontal bars */}
        <line
          x1="56"
          y1="8"
          x2="83"
          y2="8"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        <line
          x1="56"
          y1="23"
          x2="83"
          y2="23"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        <line
          x1="56"
          y1="38"
          x2="83"
          y2="38"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
        />

        {/* O: geometric circle */}
        <circle
          cx="113"
          cy="23"
          r="15.5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
        />
      </svg>
    </div>
  );
}

export function PhoneUserIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" stroke="#1E252D" strokeWidth="1.65" />
      <circle cx="12" cy="9.5" r="2.8" stroke="#1E252D" strokeWidth="1.65" />
      <path
        d="M6.8 18.6C7.8 15.9 9.7 14.5 12 14.5C14.3 14.5 16.2 15.9 17.2 18.6"
        stroke="#1E252D"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PadlockIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="10.5"
        rx="2.2"
        stroke="#1E252D"
        strokeWidth="1.65"
      />
      <path
        d="M8 10.5V7.5C8 5.29086 9.79086 3.5 12 3.5C14.2091 3.5 16 5.29086 16 7.5V10.5"
        stroke="#1E252D"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <line
        x1="12"
        y1="14.5"
        x2="12"
        y2="17"
        stroke="#1E252D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PinIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="6.5"
        width="17"
        height="11"
        rx="2.5"
        stroke="#1E252D"
        strokeWidth="1.65"
      />
      <circle cx="8" cy="12" r="1.15" fill="#1E252D" />
      <circle cx="12" cy="12" r="1.15" fill="#1E252D" />
      <circle cx="16" cy="12" r="1.15" fill="#1E252D" />
    </svg>
  );
}
