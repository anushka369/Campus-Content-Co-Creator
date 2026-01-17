/**
 * Service Fallback Component
 * Provides graceful degradation when services are unavailable
 */

'use client';

import React from 'react';

interface ServiceFallbackProps {
  serviceName: string;
  fallbackContent?: React.ReactNode;
  onRetry?: () => void;
  showRetry?: boolean;
}

export const ServiceFallback: React.FC<ServiceFallbackProps> = ({
  serviceName,
  fallbackContent,
  onRetry,
  showRetry = true,
}) => {
  if (fallbackContent) {
    return <>{fallbackContent}</>;
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-200 mb-4">
        <svg
          className="w-6 h-6 text-gray-500"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>

      <h3 className="text-sm font-medium text-gray-900 mb-2">
        {serviceName} Temporarily Unavailable
      </h3>

      <p className="text-xs text-gray-600 mb-4">
        This feature is currently unavailable. We're working to restore it.
      </p>

      {showRetry && onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Try Again
        </button>
      )}
    </div>
  );
};
