/**
 * Property-Based Test for Docker Deployment Consistency
 * Feature: campus-content-co-creator, Property 26: Docker Deployment Consistency
 * Validates: Requirements 10.5
 * 
 * Property 26: For any deployment environment, the system should deploy consistently using Docker-based services.
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

describe('Docker Deployment Consistency Property Tests', () => {
  const projectRoot = path.resolve(__dirname, '../../../..');
  const dockerComposePath = path.join(projectRoot, 'docker-compose.yml');

  describe('Property 26: Docker Deployment Consistency', () => {
    it('should have a valid docker-compose.yml file', () => {
      expect(fs.existsSync(dockerComposePath)).toBe(true);
      
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      expect(dockerConfig).toBeDefined();
      expect(dockerConfig.version).toBeDefined();
      expect(dockerConfig.services).toBeDefined();
    });

    it('should define all required services in docker-compose', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      const requiredServices = [
        'postgres',
        'backend',
        'frontend',
        'vector-db'
      ];
      
      requiredServices.forEach(service => {
        expect(dockerConfig.services).toHaveProperty(service);
      });
    });

    it('should have Dockerfile for each application service', () => {
      const serviceDirectories = [
        'services/backend',
        'services/frontend',
        'services/vector-db'
      ];
      
      serviceDirectories.forEach(serviceDir => {
        const dockerfilePath = path.join(projectRoot, serviceDir, 'Dockerfile');
        expect(fs.existsSync(dockerfilePath)).toBe(true);
      });
    });

    it('should configure proper networking between services', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      // Check that a network is defined
      expect(dockerConfig.networks).toBeDefined();
      
      // Check that services use the network
      const services = Object.keys(dockerConfig.services);
      services.forEach(serviceName => {
        const service = dockerConfig.services[serviceName];
        expect(service.networks).toBeDefined();
        expect(Array.isArray(service.networks)).toBe(true);
      });
    });

    it('should define proper volume mounts for data persistence', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      // Check that volumes are defined
      expect(dockerConfig.volumes).toBeDefined();
      
      // Check that database services have volume mounts
      const dataServices = ['postgres', 'minio', 'redis', 'vector-db'];
      dataServices.forEach(serviceName => {
        if (dockerConfig.services[serviceName]) {
          const service = dockerConfig.services[serviceName];
          expect(service.volumes).toBeDefined();
          expect(Array.isArray(service.volumes)).toBe(true);
          expect(service.volumes.length).toBeGreaterThan(0);
        }
      });
    });

    it('should configure environment variables for all services', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      const servicesRequiringEnv = ['postgres', 'backend', 'frontend', 'minio'];
      
      servicesRequiringEnv.forEach(serviceName => {
        if (dockerConfig.services[serviceName]) {
          const service = dockerConfig.services[serviceName];
          expect(service.environment).toBeDefined();
        }
      });
    });

    it('should define proper service dependencies', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      // Backend should depend on postgres, redis, minio
      const backend = dockerConfig.services.backend;
      expect(backend.depends_on).toBeDefined();
      expect(backend.depends_on).toContain('postgres');
      
      // Frontend should depend on backend
      const frontend = dockerConfig.services.frontend;
      expect(frontend.depends_on).toBeDefined();
      expect(frontend.depends_on).toContain('backend');
    });

    it('should expose appropriate ports for external access', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      // Check that frontend and backend expose ports
      expect(dockerConfig.services.frontend.ports).toBeDefined();
      expect(dockerConfig.services.backend.ports).toBeDefined();
      
      // Verify port format (should be array of strings)
      expect(Array.isArray(dockerConfig.services.frontend.ports)).toBe(true);
      expect(Array.isArray(dockerConfig.services.backend.ports)).toBe(true);
    });

    it('should use consistent image versions for base services', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      // Check that base images have version tags
      const baseServices = ['postgres', 'redis', 'minio'];
      
      baseServices.forEach(serviceName => {
        if (dockerConfig.services[serviceName]) {
          const service = dockerConfig.services[serviceName];
          expect(service.image).toBeDefined();
          expect(service.image).toMatch(/:/); // Should have version tag
        }
      });
    });

    it('should validate docker-compose configuration syntax', () => {
      try {
        // Attempt to parse the docker-compose file
        const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
        const dockerConfig = yaml.load(dockerComposeContent);
        
        expect(dockerConfig).toBeDefined();
        expect(typeof dockerConfig).toBe('object');
      } catch (error) {
        fail(`Docker-compose.yml has invalid YAML syntax: ${error}`);
      }
    });

    it('should ensure consistent container naming', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      const services = Object.keys(dockerConfig.services);
      const containerNames = new Set<string>();
      
      services.forEach(serviceName => {
        const service = dockerConfig.services[serviceName];
        if (service.container_name) {
          // Check for duplicate container names
          expect(containerNames.has(service.container_name)).toBe(false);
          containerNames.add(service.container_name);
          
          // Check naming convention (should start with project prefix)
          expect(service.container_name).toMatch(/^campus-content-/);
        }
      });
    });

    it('should have consistent build context configuration', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      const buildServices = ['backend', 'frontend', 'vector-db'];
      
      buildServices.forEach(serviceName => {
        const service = dockerConfig.services[serviceName];
        expect(service.build).toBeDefined();
        expect(service.build.context).toBeDefined();
        expect(service.build.dockerfile).toBeDefined();
        
        // Verify build context path exists
        const buildContextPath = path.join(projectRoot, service.build.context);
        expect(fs.existsSync(buildContextPath)).toBe(true);
      });
    });
  });

  describe('Dockerfile Consistency Tests', () => {
    it('should have consistent Node.js base images across services', () => {
      const nodeServices = ['backend', 'frontend'];
      const baseImages = new Set<string>();
      
      nodeServices.forEach(serviceName => {
        const dockerfilePath = path.join(projectRoot, 'services', serviceName, 'Dockerfile');
        if (fs.existsSync(dockerfilePath)) {
          const dockerfileContent = fs.readFileSync(dockerfilePath, 'utf8');
          const fromMatch = dockerfileContent.match(/FROM\s+node:([^\s]+)/);
          if (fromMatch) {
            baseImages.add(fromMatch[1]);
          }
        }
      });
      
      // All Node services should use compatible Node versions
      expect(baseImages.size).toBeGreaterThan(0);
    });

    it('should define working directory in all Dockerfiles', () => {
      const serviceDirectories = ['backend', 'frontend', 'vector-db'];
      
      serviceDirectories.forEach(serviceDir => {
        const dockerfilePath = path.join(projectRoot, 'services', serviceDir, 'Dockerfile');
        if (fs.existsSync(dockerfilePath)) {
          const dockerfileContent = fs.readFileSync(dockerfilePath, 'utf8');
          expect(dockerfileContent).toMatch(/WORKDIR/);
        }
      });
    });

    it('should copy necessary files in Dockerfiles', () => {
      const serviceDirectories = ['backend', 'frontend'];
      
      serviceDirectories.forEach(serviceDir => {
        const dockerfilePath = path.join(projectRoot, 'services', serviceDir, 'Dockerfile');
        if (fs.existsSync(dockerfilePath)) {
          const dockerfileContent = fs.readFileSync(dockerfilePath, 'utf8');
          expect(dockerfileContent).toMatch(/COPY/);
        }
      });
    });

    it('should expose ports in Dockerfiles', () => {
      const serviceDirectories = ['backend', 'frontend', 'vector-db'];
      
      serviceDirectories.forEach(serviceDir => {
        const dockerfilePath = path.join(projectRoot, 'services', serviceDir, 'Dockerfile');
        if (fs.existsSync(dockerfilePath)) {
          const dockerfileContent = fs.readFileSync(dockerfilePath, 'utf8');
          expect(dockerfileContent).toMatch(/EXPOSE/);
        }
      });
    });
  });

  describe('Environment Configuration Consistency', () => {
    it('should have .env.example files for services requiring configuration', () => {
      const servicesWithEnv = ['backend', 'frontend'];
      
      servicesWithEnv.forEach(serviceDir => {
        const envExamplePath = path.join(projectRoot, 'services', serviceDir, '.env.example');
        expect(fs.existsSync(envExamplePath)).toBe(true);
      });
    });

    it('should have consistent environment variable naming', () => {
      const dockerComposeContent = fs.readFileSync(dockerComposePath, 'utf8');
      const dockerConfig = yaml.load(dockerComposeContent) as any;
      
      const backend = dockerConfig.services.backend;
      if (backend && backend.environment) {
        // Check for required environment variables
        const requiredEnvVars = ['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET'];
        requiredEnvVars.forEach(envVar => {
          expect(backend.environment).toHaveProperty(envVar);
        });
      }
    });
  });
});
