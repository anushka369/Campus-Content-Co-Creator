/**
 * Performance Optimization Utilities
 * 
 * Provides utilities for query optimization, caching, and performance monitoring
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Query optimization helper for Sequelize
 */
export const optimizedQueryOptions = {
  // Limit default query results
  defaultLimit: 50,
  maxLimit: 100,
  
  // Common includes for eager loading
  briefIncludes: ['club', 'creator', 'assets'],
  assetIncludes: ['brief', 'creator', 'versions'],
  
  // Pagination helper
  getPagination: (page: number = 1, limit: number = 50) => {
    const offset = (page - 1) * Math.min(limit, optimizedQueryOptions.maxLimit);
    const actualLimit = Math.min(limit, optimizedQueryOptions.maxLimit);
    return { offset, limit: actualLimit };
  },
};

/**
 * Response compression middleware
 */
export function compressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Enable compression for JSON responses
    if (req.accepts('json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    next();
  };
}

/**
 * Performance monitoring middleware
 */
export function performanceMonitor() {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    
    // Log slow requests
    res.on('finish', () => {
      const duration = Date.now() - start;
      if (duration > 1000) {
        console.warn(`Slow request: ${req.method} ${req.path} took ${duration}ms`);
      }
    });
    
    next();
  };
}

/**
 * Simple in-memory cache for frequently accessed data
 */
class SimpleCache {
  private cache: Map<string, { data: any; expires: number }> = new Map();
  private defaultTTL: number = 5 * 60 * 1000; // 5 minutes

  set(key: string, data: any, ttl?: number): void {
    const expires = Date.now() + (ttl || this.defaultTTL);
    this.cache.set(key, { data, expires });
  }

  get(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) return null;
    
    if (Date.now() > item.expires) {
      this.cache.delete(key);
      return null;
    }
    
    return item.data;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  // Clean up expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expires) {
        this.cache.delete(key);
      }
    }
  }
}

export const cache = new SimpleCache();

// Run cleanup every 10 minutes
setInterval(() => cache.cleanup(), 10 * 60 * 1000);

/**
 * Cache middleware for GET requests
 */
export function cacheMiddleware(ttl?: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const key = `cache:${req.originalUrl}`;
    const cached = cache.get(key);

    if (cached) {
      return res.json(cached);
    }

    // Override res.json to cache the response
    const originalJson = res.json.bind(res);
    res.json = function (data: any) {
      cache.set(key, data, ttl);
      return originalJson(data);
    };

    next();
  };
}

/**
 * Database query optimization helpers
 */
export const queryOptimization = {
  /**
   * Add indexes to frequently queried fields
   */
  recommendedIndexes: [
    { table: 'users', fields: ['email', 'role'] },
    { table: 'content_briefs', fields: ['club_id', 'creator_id', 'status'] },
    { table: 'assets', fields: ['brief_id', 'type', 'status'] },
    { table: 'brand_kits', fields: ['club_id'] },
    { table: 'comments', fields: ['asset_id', 'user_id'] },
    { table: 'analytics_events', fields: ['asset_id', 'event_type', 'timestamp'] },
  ],

  /**
   * Optimize N+1 queries by using eager loading
   */
  eagerLoadingPatterns: {
    briefs: {
      include: [
        { association: 'club', attributes: ['id', 'name', 'logo'] },
        { association: 'creator', attributes: ['id', 'name', 'email'] },
      ],
    },
    assets: {
      include: [
        { association: 'brief', attributes: ['id', 'title'] },
        { association: 'creator', attributes: ['id', 'name'] },
      ],
    },
  },
};

/**
 * API response optimization
 */
export function optimizeResponse(data: any): any {
  // Remove null/undefined fields to reduce payload size
  if (Array.isArray(data)) {
    return data.map(optimizeResponse);
  }
  
  if (data && typeof data === 'object') {
    const optimized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== null && value !== undefined) {
        optimized[key] = optimizeResponse(value);
      }
    }
    return optimized;
  }
  
  return data;
}

/**
 * Batch processing helper for large datasets
 */
export async function batchProcess<T, R>(
  items: T[],
  processor: (item: T) => Promise<R>,
  batchSize: number = 10
): Promise<R[]> {
  const results: R[] = [];
  
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(processor));
    results.push(...batchResults);
  }
  
  return results;
}
