/**
 * Network Status Banner Component
 * Displays network quality information and data saving mode
 */

'use client';

import React from 'react';
import { useAdaptiveUI } from '@/hooks/useAdaptiveUI';

export const NetworkStatusBanner: React.FC = () => {
  const { networkStatus, config, isOnline } = useAdaptiveUI();
  const [isDismissed, setIsDismissed] = React.useState(false);

  if (isDismissed) {
    return null;
  }

  if (!config.showDataSavingBanner && isOnline) {
    return null;
  }

  const getBannerColor = () => {
    if (!isOnline) {
      return 'bg-red-50 border-red-200 text-red-800';
    }
    if (networkStatus.quality === 'low') {
      return 'bg-yellow-50 border-yellow-200 text-yellow-800';
    }
    return 'bg-blue-50 border-blue-200 text-blue-800';
  };

  const getMessage = () => {
    if (!isOnline) {
      return 'You are currently offline. Some features may be unavailable.';
    }
    if (networkStatus.quality === 'low') {
      return 'Slow connection detected. Data saving mode is enabled.';
    }
    return 'Data saving mode is enabled.';
  };

  return (
    <div className={`border-b ${getBannerColor()} px-4 py-3`}>
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center">
          <svg
            className="w-5 h-5 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span className="text-sm font-medium">{getMessage()}</span>
        </div>

        <button
          onClick={() => setIsDismissed(true)}
          className="ml-4 text-sm font-medium hover:underline focus:outline-none"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
