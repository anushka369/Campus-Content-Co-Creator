/**
 * Error Handler Hook
 * Provides error handling with retry logic and state management
 */

'use client';

import { useState, useCallback } from 'react';
import { ErrorHandler, AppError } from '@/utils/errorHandler';

interface UseErrorHandlerOptions {
  maxRetries?: number;
  retryDelay?: number;
  onError?: (error: AppError) => void;
}

export function useErrorHandler(options: UseErrorHandlerOptions = {}) {
  const { maxRetries = 3, retryDelay = 1000, onError } = options;

  const [error, setError] = useState<AppError | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleError = useCallback(
    (err: any) => {
      const appError = ErrorHandler.parseError(err);
      ErrorHandler.logError(appError);
      setError(appError);

      if (onError) {
        onError(appError);
      }
    },
    [onError]
  );

  const retry = useCallback(
    async (fn: () => Promise<any>) => {
      if (retryCount >= maxRetries) {
        return;
      }

      setIsRetrying(true);
      setRetryCount((prev) => prev + 1);

      try {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        const result = await fn();
        setError(null);
        setRetryCount(0);
        return result;
      } catch (err) {
        handleError(err);
      } finally {
        setIsRetrying(false);
      }
    },
    [retryCount, maxRetries, retryDelay, handleError]
  );

  const clearError = useCallback(() => {
    setError(null);
    setRetryCount(0);
  }, []);

  const canRetry = error?.retryable && retryCount < maxRetries;

  return {
    error,
    handleError,
    retry,
    clearError,
    canRetry,
    isRetrying,
    retryCount,
  };
}
