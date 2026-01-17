/**
 * Service Client Utility
 * Provides a consistent interface for inter-service communication
 */

import { serviceRegistry } from '../middleware/serviceRegistry';

export interface ServiceRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: any;
  headers?: Record<string, string>;
  timeout?: number;
}

export class ServiceClient {
  /**
   * Make a request to another service
   */
  static async request(
    serviceName: string,
    path: string,
    options: ServiceRequestOptions = {}
  ): Promise<any> {
    const service = serviceRegistry.getService(serviceName);

    if (!service) {
      throw new Error(`Service ${serviceName} not found in registry`);
    }

    if (service.status === 'unhealthy') {
      throw new Error(`Service ${serviceName} is currently unavailable`);
    }

    const {
      method = 'GET',
      body,
      headers = {},
      timeout = 30000,
    } = options;

    const url = `${service.url}${path}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...headers,
      };

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error?.message || `Service request failed: ${response.status}`
        );
      }

      return await response.json();
    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new Error(`Request to ${serviceName} timed out`);
      }

      throw error;
    }
  }

  /**
   * GET request to a service
   */
  static async get(
    serviceName: string,
    path: string,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(serviceName, path, { method: 'GET', headers });
  }

  /**
   * POST request to a service
   */
  static async post(
    serviceName: string,
    path: string,
    body: any,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(serviceName, path, { method: 'POST', body, headers });
  }

  /**
   * PUT request to a service
   */
  static async put(
    serviceName: string,
    path: string,
    body: any,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(serviceName, path, { method: 'PUT', body, headers });
  }

  /**
   * DELETE request to a service
   */
  static async delete(
    serviceName: string,
    path: string,
    headers?: Record<string, string>
  ): Promise<any> {
    return this.request(serviceName, path, { method: 'DELETE', headers });
  }

  /**
   * Check if a service is available
   */
  static async isServiceAvailable(serviceName: string): Promise<boolean> {
    return await serviceRegistry.checkServiceHealth(serviceName);
  }
}
