/**
 * Loading State Component
 * Displays loading indicators with adaptive behavior
 */

'use client';

import React from 'react';
import { networkMonitor } from '@/utils/networkMonitor';

interface LoadingStateProps {
  message?: string;
  fullScreen?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading...',
  fullScreen = false,
  size = 'medium',
}) => {
  const [showSlowWarning, setShowSlowWarning] = React.useState(false);

  React.useEffect(() => {
    const networkStatus = networkMonitor.getStatus();
    
    // Show warning if network is slow
    if (networkStatus.quality === 'low') {
      const timer = setTimeout(() => {
        setShowSlowWarning(true);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  const sizeClasses = {
    small: 'w-6 h-6',
    medium: 'w-12 h-12',
    large: 'w-16 h-16',
  };

  const containerClasses = fullScreen
    ? 'min-h-screen flex items-center justify-center bg-gray-50'
    : 'flex items-center justify-center p-8';

  return (
    <div className={containerClasses}>
      <div className="text-center">
        <div className="inline-block">
          <svg
            className={`${sizeClasses[size]} animate-spin text-blue-600`}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>

        <p className="mt-4 text-sm text-gray-600">{message}</p>

        {showSlowWarning && (
          <p className="mt-2 text-xs text-yellow-600">
            This is taking longer than usual. Your connection may be slow.
          </p>
        )}
      </div>
    </div>
  );
};

export const LoadingSkeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => {
  return (
    <div className="animate-pulse space-y-4">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-4 bg-gray-200 rounded w-full" />
      ))}
    </div>
  );
};
