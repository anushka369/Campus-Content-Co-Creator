/**
 * Health Check and Monitoring Routes
 * Provides detailed health status for the system and all services
 */

import { Router, Request, Response } from 'express';
import { serviceRegistry } from '../middleware/serviceRegistry';
import { apiGateway } from '../middleware/apiGateway';
import { sequelize } from '../models';

const router = Router();

/**
 * Basic health check
 * GET /health
 */
router.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'campus-content-backend',
    version: '1.0.0',
    uptime: process.uptime(),
  });
});

/**
 * Detailed health check with all services
 * GET /health/detailed
 */
router.get('/health/detailed', async (req: Request, res: Response) => {
  try {
    // Check database connection
    let dbStatus = 'healthy';
    try {
      await sequelize.authenticate();
    } catch (error) {
      dbStatus = 'unhealthy';
    }

    // Check all registered services
    const serviceHealthChecks = await serviceRegistry.checkAllServicesHealth();
    const services = serviceRegistry.getAllServices();

    const serviceStatuses = services.map((service) => ({
      name: service.name,
      url: service.url,
      status: service.status,
      lastChecked: service.lastChecked,
    }));

    // Get service status summary
    const summary = serviceRegistry.getStatusSummary();

    // Overall system health
    const overallHealthy =
      dbStatus === 'healthy' &&
      summary.unhealthy === 0 &&
      summary.unknown < summary.total;

    res.json({
      status: overallHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      service: 'campus-content-backend',
      version: '1.0.0',
      uptime: process.uptime(),
      database: {
        status: dbStatus,
        type: 'PostgreSQL',
      },
      services: serviceStatuses,
      summary: {
        total: summary.total,
        healthy: summary.healthy,
        unhealthy: summary.unhealthy,
        unknown: summary.unknown,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
    });
  }
});

/**
 * Readiness check (for Kubernetes/Docker)
 * GET /health/ready
 */
router.get('/health/ready', async (req: Request, res: Response) => {
  try {
    // Check if database is ready
    await sequelize.authenticate();

    // Check if critical services are available
    const summary = serviceRegistry.getStatusSummary();
    const isReady = summary.unhealthy === 0;

    if (isReady) {
      res.json({
        status: 'ready',
        timestamp: new Date().toISOString(),
      });
    } else {
      res.status(503).json({
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        reason: 'Some services are unhealthy',
      });
    }
  } catch (error: any) {
    res.status(503).json({
      status: 'not_ready',
      timestamp: new Date().toISOString(),
      reason: error.message,
    });
  }
});

/**
 * Liveness check (for Kubernetes/Docker)
 * GET /health/live
 */
router.get('/health/live', (req: Request, res: Response) => {
  // Simple check that the process is running
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

/**
 * Gateway metrics
 * GET /health/metrics
 */
router.get('/health/metrics', (req: Request, res: Response) => {
  const metrics = apiGateway.getMetrics();
  const summary = serviceRegistry.getStatusSummary();

  res.json({
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      used: process.memoryUsage().heapUsed,
      total: process.memoryUsage().heapTotal,
      external: process.memoryUsage().external,
      rss: process.memoryUsage().rss,
    },
    services: summary,
    gatewayRequests: metrics,
  });
});

export default router;
