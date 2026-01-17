/**
 * Service Registry for Microservices Communication
 * Manages service discovery and health monitoring
 */

export interface ServiceEndpoint {
  name: string;
  url: string;
  healthCheckPath: string;
  status: 'healthy' | 'unhealthy' | 'unknown';
  lastChecked?: Date;
  metadata?: Record<string, any>;
}

export class ServiceRegistry {
  private services: Map<string, ServiceEndpoint> = new Map();
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private readonly HEALTH_CHECK_INTERVAL = 30000; // 30 seconds

  constructor() {
    this.initializeServices();
  }

  /**
   * Initialize service endpoints from environment variables
   */
  private initializeServices(): void {
    // Core backend service (self)
    this.registerService({
      name: 'backend',
      url: process.env.BACKEND_URL || 'http://localhost:3001',
      healthCheckPath: '/health',
      status: 'healthy',
    });

    // AI Service
    this.registerService({
      name: 'ai-service',
      url: process.env.AI_SERVICE_URL || 'http://localhost:3002',
      healthCheckPath: '/health',
      status: 'unknown',
    });

    // Vector DB Service
    this.registerService({
      name: 'vector-db',
      url: process.env.VECTOR_DB_URL || 'http://localhost:8000',
      healthCheckPath: '/health',
      status: 'unknown',
    });

    // Frontend Service
    this.registerService({
      name: 'frontend',
      url: process.env.FRONTEND_URL || 'http://localhost:3000',
      healthCheckPath: '/api/health',
      status: 'unknown',
    });
  }

  /**
   * Register a new service endpoint
   */
  registerService(endpoint: ServiceEndpoint): void {
    this.services.set(endpoint.name, endpoint);
  }

  /**
   * Get service endpoint by name
   */
  getService(name: string): ServiceEndpoint | undefined {
    return this.services.get(name);
  }

  /**
   * Get all registered services
   */
  getAllServices(): ServiceEndpoint[] {
    return Array.from(this.services.values());
  }

  /**
   * Check health of a specific service
   */
  async checkServiceHealth(name: string): Promise<boolean> {
    const service = this.services.get(name);
    if (!service) {
      return false;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch(`${service.url}${service.healthCheckPath}`, {
        signal: controller.signal,
        method: 'GET',
      });

      clearTimeout(timeoutId);

      const isHealthy = response.ok;
      service.status = isHealthy ? 'healthy' : 'unhealthy';
      service.lastChecked = new Date();

      this.services.set(name, service);
      return isHealthy;
    } catch (error) {
      service.status = 'unhealthy';
      service.lastChecked = new Date();
      this.services.set(name, service);
      return false;
    }
  }

  /**
   * Check health of all services
   */
  async checkAllServicesHealth(): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();
    const checks = Array.from(this.services.keys()).map(async (name) => {
      const isHealthy = await this.checkServiceHealth(name);
      results.set(name, isHealthy);
    });

    await Promise.all(checks);
    return results;
  }

  /**
   * Start periodic health checks
   */
  startHealthChecks(): void {
    if (this.healthCheckInterval) {
      return; // Already running
    }

    console.log('Starting periodic health checks...');
    this.healthCheckInterval = setInterval(async () => {
      await this.checkAllServicesHealth();
    }, this.HEALTH_CHECK_INTERVAL);
  }

  /**
   * Stop periodic health checks
   */
  stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
      console.log('Stopped periodic health checks.');
    }
  }

  /**
   * Get service status summary
   */
  getStatusSummary(): {
    total: number;
    healthy: number;
    unhealthy: number;
    unknown: number;
  } {
    const services = Array.from(this.services.values());
    return {
      total: services.length,
      healthy: services.filter((s) => s.status === 'healthy').length,
      unhealthy: services.filter((s) => s.status === 'unhealthy').length,
      unknown: services.filter((s) => s.status === 'unknown').length,
    };
  }
}

// Singleton instance
export const serviceRegistry = new ServiceRegistry();
