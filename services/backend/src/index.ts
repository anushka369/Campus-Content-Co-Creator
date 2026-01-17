import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import * as dotenv from 'dotenv';
import session from 'express-session';
import { sequelize, initializeAssociations } from './models';
import passport from './config/passport';
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import briefsRoutes from './routes/briefs';
import aiRoutes from './routes/ai';
import brandKitRoutes from './routes/brandkits';
import commentsRoutes from './routes/comments';
import notificationsRoutes from './routes/notifications';
import approvalsRoutes from './routes/approvals';
import complianceRoutes from './routes/compliance';
import exportsRoutes from './routes/exports';
import socialMediaRoutes from './routes/socialMedia';
import analyticsRoutes from './routes/analytics';
import healthRoutes from './routes/health';
import { initializeWebSocketService } from './services/websocketService';
import { serviceRegistry } from './middleware/serviceRegistry';
import { apiGateway } from './middleware/apiGateway';

// Import type definitions
import './types/express';
import './types/passport-microsoft';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session middleware for OAuth
app.use(session({
  secret: process.env.SESSION_SECRET || 'campus-content-session-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// API Gateway middleware (for service-to-service routing)
app.use(apiGateway.middleware());

// Health check routes (must be before other routes)
app.use(healthRoutes);

// Health check endpoint (legacy, kept for backward compatibility)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'campus-content-backend',
    version: '1.0.0'
  });
});

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/briefs', briefsRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1', brandKitRoutes);
app.use('/api/v1', commentsRoutes);
app.use('/api/v1/notifications', notificationsRoutes);
app.use('/api/v1', approvalsRoutes);
app.use('/api/v1/compliance', complianceRoutes);
app.use('/api/v1', exportsRoutes);
app.use('/api/v1', socialMediaRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

// API routes placeholder
app.get('/api/v1', (req, res) => {
  res.json({
    message: 'Campus Content Co-Creator API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/v1/auth',
      briefs: '/api/v1/briefs',
      ai: '/api/v1/ai',
      assets: '/api/v1/assets',
      clubs: '/api/v1/clubs',
      brand_kits: '/api/v1/clubs/:clubId/brand-kit',
      comments: '/api/v1/assets/:assetId/comments',
      compliance: '/api/v1/compliance',
      notifications: '/api/v1/notifications',
      versions: '/api/v1/assets/:assetId/versions',
      approvals: '/api/v1/reviews/pending',
      exports: '/api/v1/assets/:assetId/export',
      social_media: '/api/v1/social-media/platforms',
      analytics: '/api/v1/analytics'
    }
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal Server Error',
      status: err.status || 500
    }
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: {
      message: 'Route not found',
      status: 404
    }
  });
});

// Start server
async function startServer() {
  try {
    // Initialize model associations
    initializeAssociations();
    console.log('Model associations initialized.');
    
    // Test database connection
    await sequelize.authenticate();
    console.log('Database connection established successfully.');
    
    // Sync database models (in development)
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      console.log('Database models synchronized.');
    }
    
    // Initialize WebSocket service
    const websocketService = initializeWebSocketService(server);
    console.log('WebSocket service initialized.');
    
    // Start service health checks
    serviceRegistry.startHealthChecks();
    console.log('Service health monitoring started.');
    
    // Perform initial health check
    await serviceRegistry.checkAllServicesHealth();
    const summary = serviceRegistry.getStatusSummary();
    console.log(`Service status: ${summary.healthy}/${summary.total} healthy`);
    
    server.listen(PORT, () => {
      console.log(`🚀 Campus Content Co-Creator Backend running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`📊 Detailed health: http://localhost:${PORT}/health/detailed`);
      console.log(`📊 Metrics: http://localhost:${PORT}/health/metrics`);
      console.log(`🔗 API docs: http://localhost:${PORT}/api/v1`);
      console.log(`🔌 WebSocket server ready for real-time collaboration`);
      console.log(`🌐 API Gateway routing enabled`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  serviceRegistry.stopHealthChecks();
  server.close(() => {
    console.log('HTTP server closed');
    sequelize.close();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  serviceRegistry.stopHealthChecks();
  server.close(() => {
    console.log('HTTP server closed');
    sequelize.close();
    process.exit(0);
  });
});

startServer();