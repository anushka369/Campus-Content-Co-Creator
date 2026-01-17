/**
 * API Gateway Middleware
 * Handles routing, load balancing, and request forwarding to microservices
 */

import { Request, Response, NextFunction } from 'express';
import { serviceRegistry } from './serviceRegistry';

export interface GatewayRoute {
  path: string;
  serviceName: string;
  methods?: string[];
  stripPrefix?: boolean;
}

export class APIGateway {
  private routes: GatewayRoute[] = [];
  private requestCounts: Map<string, number> = new Map();

  constructor() {
    this.initializeRoutes();
  }

  /**
   * Initialize gateway routes
   */
  private initializeRoutes(): void {
    // AI service routes
    this.addRoute({
      path: '/api/v1/ai',
      serviceName: 'ai-service',
      stripPrefix: false,
    });

    // Vector DB routes (for compliance/plagiarism)
    this.addRoute({
      path: '/api/v1/vector',
      serviceName: 'vector-db',
      stripPrefix: false,
    });
  }

  /**
   * Add a new route to the gateway
   */
  addRoute(route: GatewayRoute): void {
    this.routes.push(route);
  }

  /**
   * Find matching route for a request
   */
  private findRoute(path: string, method: string): GatewayRoute | null {
    for (const route of this.routes) {
      if (path.startsWith(route.path)) {
        if (!route.methods || route.methods.includes(method)) {
          return route;
        }
      }
    }
    return null;
  }

  /**
   * Forward request to target service
   */
  async forwardRequest(
    req: Request,
    res: Response,
    targetService: string,
    targetPath: string
  ): Promise<void> {
    const service = serviceRegistry.getService(targetService);

    if (!service) {
      res.status(503).json({
        error: {
          message: `Service ${targetService} not found`,
          status: 503,
          code: 'SERVICE_NOT_FOUND',
        },
      });
      return;
    }

    if (service.status === 'unhealthy') {
      res.status(503).json({
        error: {
          message: `Service ${targetService} is currently unavailable`,
          status: 503,
          code: 'SERVICE_UNAVAILABLE',
        },
      });
      return;
    }

    try {
      const targetUrl = `${service.url}${targetPath}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Forward authentication headers
      if (req.headers.authorization) {
        headers['Authorization'] = req.headers.authorization;
      }

      const response = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: ['POST', 'PUT', 'PATCH'].includes(req.method)
          ? JSON.stringify(req.body)
          : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Track request count for load balancing metrics
      const count = this.requestCounts.get(targetService) || 0;
      this.requestCounts.set(targetService, count + 1);

      // Forward response
      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error: any) {
      console.error(`Error forwarding request to ${targetService}:`, error);

      if (error.name === 'AbortError') {
        res.status(504).json({
          error: {
            message: 'Gateway timeout',
            status: 504,
            code: 'GATEWAY_TIMEOUT',
          },
        });
      } else {
        res.status(502).json({
          error: {
            message: 'Bad gateway',
            status: 502,
            code: 'BAD_GATEWAY',
            details: error.message,
          },
        });
      }
    }
  }

  /**
   * Gateway middleware handler
   */
  middleware() {
    return async (req: Request, res: Response, next: NextFunction) => {
      const route = this.findRoute(req.path, req.method);

      if (!route) {
        // Not a gateway route, pass to next middleware
        return next();
      }

      // Determine target path
      let targetPath = req.path;
      if (route.stripPrefix) {
        targetPath = req.path.replace(route.path, '');
      }

      // Forward the request
      await this.forwardRequest(req, res, route.serviceName, targetPath);
    };
  }

  /**
   * Get load balancing metrics
   */
  getMetrics(): Record<string, number> {
    return Object.fromEntries(this.requestCounts);
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.requestCounts.clear();
  }
}

// Singleton instance
export const apiGateway = new APIGateway();
