import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
  textClassName?: string;
}

/**
 * Original Attendance logo combining a face-scanning frame and an attendance checkmark.
 */
export function Logo({ className = 'h-9 w-9', showText = true, textClassName = '' }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill="#059669" />
        {/* Face scanning corner brackets */}
        <path
          d="M9 14V11C9 9.89543 9.89543 9 11 9H14"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M26 9H29C30.1046 9 31 9.89543 31 11V14"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M9 26V29C9 30.1046 9.89543 31 11 31H14"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M26 31H29C30.1046 31 31 30.1046 31 29V26"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Attendance Checkmark inside frame */}
        <path
          d="M14.5 20.5L18.2 24.2L26 16.2"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span
          className={`text-lg font-bold tracking-tight text-slate-900 dark:text-white ${textClassName}`}
        >
          Attendance
        </span>
      )}
    </div>
  );
}
