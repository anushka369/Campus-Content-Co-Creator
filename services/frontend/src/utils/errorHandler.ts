/**
 * Error Handler Utility
 * Provides comprehensive error handling and user-friendly error messages
 */

export enum ErrorType {
  NETWORK = 'NETWORK',
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',
  VALIDATION = 'VALIDATION',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  TIMEOUT = 'TIMEOUT',
  UNKNOWN = 'UNKNOWN',
}

export interface AppError {
  type: ErrorType;
  message: string;
  userMessage: string;
  code?: string;
  details?: any;
  recoverable: boolean;
  retryable: boolean;
}

export class ErrorHandler {
  /**
   * Parse error from API response
   */
  static parseError(error: any): AppError {
    // Network errors
    if (!navigator.onLine) {
      return {
        type: ErrorType.NETWORK,
        message: 'No internet connection',
        userMessage: 'You appear to be offline. Please check your internet connection.',
        recoverable: true,
        retryable: true,
      };
    }

    // Timeout errors
    if (error.name === 'AbortError' || error.message?.includes('timeout')) {
      return {
        type: ErrorType.TIMEOUT,
        message: 'Request timed out',
        userMessage: 'The request took too long. Please try again.',
        recoverable: true,
        retryable: true,
      };
    }

    // HTTP status code errors
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      switch (status) {
        case 401:
          return {
            type: ErrorType.AUTHENTICATION,
            message: 'Authentication failed',
            userMessage: 'Your session has expired. Please log in again.',
            code: data?.error?.code,
            recoverable: true,
            retryable: false,
          };

        case 403:
          return {
            type: ErrorType.AUTHORIZATION,
            message: 'Access denied',
            userMessage: 'You do not have permission to perform this action.',
            code: data?.error?.code,
            recoverable: false,
            retryable: false,
          };

        case 400:
          return {
            type: ErrorType.VALIDATION,
            message: data?.error?.message || 'Invalid request',
            userMessage: data?.error?.message || 'Please check your input and try again.',
            code: data?.error?.code,
            details: data?.error?.details,
            recoverable: true,
            retryable: false,
          };

        case 503:
          return {
            type: ErrorType.SERVICE_UNAVAILABLE,
            message: 'Service temporarily unavailable',
            userMessage: 'The service is temporarily unavailable. Please try again in a moment.',
            code: data?.error?.code,
            recoverable: true,
            retryable: true,
          };

        case 504:
          return {
            type: ErrorType.TIMEOUT,
            message: 'Gateway timeout',
            userMessage: 'The request took too long. Please try again.',
            recoverable: true,
            retryable: true,
          };

        default:
          return {
            type: ErrorType.UNKNOWN,
            message: data?.error?.message || 'An error occurred',
            userMessage: data?.error?.message || 'Something went wrong. Please try again.',
            code: data?.error?.code,
            recoverable: true,
            retryable: true,
          };
      }
    }

    // Generic error
    return {
      type: ErrorType.UNKNOWN,
      message: error.message || 'Unknown error',
      userMessage: 'An unexpected error occurred. Please try again.',
      recoverable: true,
      retryable: true,
    };
  }

  /**
   * Get recovery suggestions for an error
   */
  static getRecoverySuggestions(error: AppError): string[] {
    const suggestions: string[] = [];

    switch (error.type) {
      case ErrorType.NETWORK:
        suggestions.push('Check your internet connection');
        suggestions.push('Try refreshing the page');
        break;

      case ErrorType.AUTHENTICATION:
        suggestions.push('Log in again');
        suggestions.push('Clear your browser cache');
        break;

      case ErrorType.AUTHORIZATION:
        suggestions.push('Contact your administrator for access');
        break;

      case ErrorType.VALIDATION:
        suggestions.push('Review your input');
        if (error.details) {
          suggestions.push('Check the highlighted fields');
        }
        break;

      case ErrorType.SERVICE_UNAVAILABLE:
        suggestions.push('Wait a moment and try again');
        suggestions.push('Check the system status page');
        break;

      case ErrorType.TIMEOUT:
        suggestions.push('Try again with a better connection');
        suggestions.push('Reduce the size of your request');
        break;

      default:
        suggestions.push('Try again');
        suggestions.push('Contact support if the problem persists');
    }

    return suggestions;
  }

  /**
   * Log error for monitoring
   */
  static logError(error: AppError, context?: any): void {
    console.error('[Error]', {
      type: error.type,
      message: error.message,
      code: error.code,
      context,
      timestamp: new Date().toISOString(),
    });
  }
}
