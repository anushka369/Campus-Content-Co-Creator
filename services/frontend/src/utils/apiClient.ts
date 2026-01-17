/**
 * API Client with Error Handling and Retry Logic
 * Provides a consistent interface for making API requests
 */

import { ErrorHandler } from './errorHandler';
import { networkMonitor } from './networkMonitor';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: any;
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

export class APIClient {
  private baseURL: string;
  private defaultTimeout: number;

  constructor(baseURL?: string) {
    this.baseURL = baseURL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    this.defaultTimeout = 30000;
  }

  /**
   * Make an API request with error handling and retry logic
   */
  async request(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<any> {
    const {
      method = 'GET',
      body,
      headers = {},
      timeout = this.defaultTimeout,
      retries = 3,
      retryDelay = 1000,
    } = options;

    // Check network status
    if (!networkMonitor.getStatus().online) {
      throw new Error('No internet connection');
    }

    const url = `${this.baseURL}${endpoint}`;
    let lastError: any;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const requestHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          ...headers,
        };

        // Add auth token if available
        const token = this.getAuthToken();
        if (token) {
          requestHeaders['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
          method,
          headers: requestHeaders,
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw {
            response: {
              status: response.status,
              data: errorData,
            },
          };
        }

        return await response.json();
      } catch (error: any) {
        lastError = error;

        // Don't retry on certain errors
        if (
          error.response?.status === 401 ||
          error.response?.status === 403 ||
          error.response?.status === 400
        ) {
          break;
        }

        // Wait before retrying
        if (attempt < retries) {
          await new Promise((resolve) =>
            setTimeout(resolve, retryDelay * (attempt + 1))
          );
        }
      }
    }

    throw lastError;
  }

  /**
   * GET request
   */
  async get(endpoint: string, headers?: Record<string, string>): Promise<any> {
    return this.request(endpoint, { method: 'GET', headers });
  }

  /**
   * POST request
   */
  async post(
    endpoint: string,
    body: any,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(endpoint, { method: 'POST', body, headers });
  }

  /**
   * PUT request
   */
  async put(
    endpoint: string,
    body: any,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(endpoint, { method: 'PUT', body, headers });
  }

  /**
   * DELETE request
   */
  async delete(endpoint: string, headers?: Record<string, string>): Promise<any> {
    return this.request(endpoint, { method: 'DELETE', headers });
  }

  /**
   * Get authentication token from storage
   */
  private getAuthToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_token');
  }
}

export const apiClient = new APIClient();
