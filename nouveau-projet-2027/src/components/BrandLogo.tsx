import React from "react";

export function BrandLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id="novaSky"
          x1="0"
          y1="0"
          x2="48"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="55%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient
          id="novaStar"
          x1="24"
          y1="7"
          x2="24"
          y2="41"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>

      {/* Fond carré arrondi */}
      <rect width="48" height="48" rx="14" fill="url(#novaSky)" />

      {/* Anneau subtil */}
      <circle
        cx="24"
        cy="24"
        r="15.5"
        stroke="#22D3EE"
        strokeOpacity="0.35"
        strokeWidth="1.4"
      />

      {/* Étoile nova à 4 branches */}
      <path
        d="M24 8.5 L26.9 21.1 L39.5 24 L26.9 26.9 L24 39.5 L21.1 26.9 L8.5 24 L21.1 21.1 Z"
        fill="url(#novaStar)"
      />

      {/* Cœur lumineux avec symbole $ */}
      <circle cx="24" cy="24" r="5.2" fill="#1E1B4B" fillOpacity="0.85" />
      <text
        x="24"
        y="27.4"
        textAnchor="middle"
        fill="#A5F3FC"
        fontSize="9.5"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        $
      </text>

      {/* Bordure externe */}
      <rect
        x="1.5"
        y="1.5"
        width="45"
        height="45"
        rx="12.5"
        stroke="#22D3EE"
        strokeOpacity="0.4"
      />
    </svg>
  );
}
