import { sequelize } from '../config/database';
import { promises as fs } from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import { createGzip } from 'zlib';

/**
 * Automated backup utilities for data protection
 */

export interface BackupOptions {
  outputDir: string;
  includeData: boolean;
  compress: boolean;
  maxBackups: number;
}

export interface BackupResult {
  success: boolean;
  filename?: string;
  size?: number;
  duration?: number;
  error?: string;
}

/**
 * Create database backup
 */
export async function createDatabaseBackup(options: Partial<BackupOptions> = {}): Promise<BackupResult> {
  const startTime = Date.now();
  
  const config = {
    outputDir: options.outputDir || './backups',
    includeData: options.includeData ?? true,
    compress: options.compress ?? true,
    maxBackups: options.maxBackups || 10
  };
  
  try {
    // Ensure backup directory exists
    await fs.mkdir(config.outputDir, { recursive: true });
    
    // Generate backup filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `campus_content_backup_${timestamp}.sql${config.compress ? '.gz' : ''}`;
    const filepath = path.join(config.outputDir, filename);
    
    // Get database connection info
    const dbUrl = new URL(process.env.DATABASE_URL || 'postgresql://campus_user:campus_password@localhost:5432/campus_content');
    
    // Prepare pg_dump command
    const pgDumpArgs = [
      '--host', dbUrl.hostname,
      '--port', dbUrl.port || '5432',
      '--username', dbUrl.username,
      '--dbname', dbUrl.pathname.slice(1), // Remove leading slash
      '--verbose',
      '--clean',
      '--if-exists',
      '--create'
    ];
    
    if (!config.includeData) {
      pgDumpArgs.push('--schema-only');
    }
    
    // Set password via environment variable
    const env = {
      ...process.env,
      PGPASSWORD: dbUrl.password
    };
    
    // Execute pg_dump
    const pgDump = spawn('pg_dump', pgDumpArgs, { env });
    
    let writeStream;
    if (config.compress) {
      const gzip = createGzip();
      writeStream = createWriteStream(filepath);
      await pipeline(pgDump.stdout, gzip, writeStream);
    } else {
      writeStream = createWriteStream(filepath);
      await pipeline(pgDump.stdout, writeStream);
    }
    
    // Wait for pg_dump to complete
    await new Promise((resolve, reject) => {
      pgDump.on('close', (code) => {
        if (code === 0) {
          resolve(code);
        } else {
          reject(new Error(`pg_dump exited with code ${code}`));
        }
      });
      
      pgDump.on('error', reject);
    });
    
    // Get file size
    const stats = await fs.stat(filepath);
    const fileSize = stats.size;
    
    // Clean up old backups
    await cleanupOldBackups(config.outputDir, config.maxBackups);
    
    const duration = Date.now() - startTime;
    
    console.log(`✅ Database backup created: ${filename} (${formatBytes(fileSize)}) in ${duration}ms`);
    
    return {
      success: true,
      filename,
      size: fileSize,
      duration
    };
    
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error('❌ Database backup failed:', errorMessage);
    
    return {
      success: false,
      duration,
      error: errorMessage
    };
  }
}

/**
 * Restore database from backup
 */
export async function restoreDatabaseBackup(backupPath: string): Promise<BackupResult> {
  const startTime = Date.now();
  
  try {
    // Check if backup file exists
    await fs.access(backupPath);
    
    // Get database connection info
    const dbUrl = new URL(process.env.DATABASE_URL || 'postgresql://campus_user:campus_password@localhost:5432/campus_content');
    
    // Prepare psql command
    const psqlArgs = [
      '--host', dbUrl.hostname,
      '--port', dbUrl.port || '5432',
      '--username', dbUrl.username,
      '--dbname', dbUrl.pathname.slice(1),
      '--file', backupPath
    ];
    
    // Set password via environment variable
    const env = {
      ...process.env,
      PGPASSWORD: dbUrl.password
    };
    
    // Execute psql restore
    const psql = spawn('psql', psqlArgs, { env });
    
    // Wait for psql to complete
    await new Promise((resolve, reject) => {
      psql.on('close', (code) => {
        if (code === 0) {
          resolve(code);
        } else {
          reject(new Error(`psql exited with code ${code}`));
        }
      });
      
      psql.on('error', reject);
    });
    
    const duration = Date.now() - startTime;
    
    console.log(`✅ Database restored from: ${backupPath} in ${duration}ms`);
    
    return {
      success: true,
      filename: path.basename(backupPath),
      duration
    };
    
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error('❌ Database restore failed:', errorMessage);
    
    return {
      success: false,
      duration,
      error: errorMessage
    };
  }
}

/**
 * Clean up old backup files
 */
async function cleanupOldBackups(backupDir: string, maxBackups: number): Promise<void> {
  try {
    const files = await fs.readdir(backupDir);
    const backupFiles = files
      .filter(file => file.startsWith('campus_content_backup_') && file.endsWith('.sql'))
      .map(async file => {
        const filepath = path.join(backupDir, file);
        const stats = await fs.stat(filepath);
        return { file, filepath, mtime: stats.mtime };
      });
    
    const backupInfo = await Promise.all(backupFiles);
    
    // Sort by modification time (newest first)
    backupInfo.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
    
    // Remove old backups
    if (backupInfo.length > maxBackups) {
      const filesToDelete = backupInfo.slice(maxBackups);
      
      for (const { filepath, file } of filesToDelete) {
        await fs.unlink(filepath);
        console.log(`🗑️  Removed old backup: ${file}`);
      }
    }
  } catch (error) {
    console.error('Warning: Failed to cleanup old backups:', error);
  }
}

/**
 * Schedule automatic backups
 */
export class BackupScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  
  constructor(
    private options: BackupOptions,
    private intervalMs: number = 24 * 60 * 60 * 1000 // 24 hours
  ) {}
  
  public start(): void {
    if (this.intervalId) {
      console.warn('Backup scheduler is already running');
      return;
    }
    
    console.log(`📅 Starting backup scheduler (interval: ${this.intervalMs}ms)`);
    
    // Run initial backup
    this.runBackup();
    
    // Schedule recurring backups
    this.intervalId = setInterval(() => {
      this.runBackup();
    }, this.intervalMs);
  }
  
  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('📅 Backup scheduler stopped');
    }
  }
  
  private async runBackup(): Promise<void> {
    try {
      const result = await createDatabaseBackup(this.options);
      if (!result.success) {
        console.error('Scheduled backup failed:', result.error);
      }
    } catch (error) {
      console.error('Scheduled backup error:', error);
    }
  }
}

/**
 * Export application data (non-database)
 */
export async function exportApplicationData(outputDir: string): Promise<BackupResult> {
  const startTime = Date.now();
  
  try {
    await fs.mkdir(outputDir, { recursive: true });
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `app_data_export_${timestamp}.json`;
    const filepath = path.join(outputDir, filename);
    
    // Collect application metadata
    const exportData = {
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      database_schema_version: await getDatabaseSchemaVersion(),
      configuration: {
        // Export non-sensitive configuration
        cors_origin: process.env.CORS_ORIGIN,
        frontend_url: process.env.FRONTEND_URL,
        node_env: process.env.NODE_ENV,
        // Don't export secrets
      }
    };
    
    await fs.writeFile(filepath, JSON.stringify(exportData, null, 2));
    
    const stats = await fs.stat(filepath);
    const duration = Date.now() - startTime;
    
    console.log(`✅ Application data exported: ${filename} in ${duration}ms`);
    
    return {
      success: true,
      filename,
      size: stats.size,
      duration
    };
    
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error('❌ Application data export failed:', errorMessage);
    
    return {
      success: false,
      duration,
      error: errorMessage
    };
  }
}

/**
 * Get current database schema version
 */
async function getDatabaseSchemaVersion(): Promise<string> {
  try {
    const [results] = await sequelize.query(
      "SELECT version FROM SequelizeMeta ORDER BY version DESC LIMIT 1"
    );
    
    if (Array.isArray(results) && results.length > 0) {
      return (results[0] as any).version;
    }
    
    return 'unknown';
  } catch (error) {
    return 'error';
  }
}

/**
 * Format bytes to human readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Verify backup integrity
 */
export async function verifyBackupIntegrity(backupPath: string): Promise<boolean> {
  try {
    // Check if file exists and is readable
    await fs.access(backupPath, fs.constants.R_OK);
    
    // Check file size (should not be empty)
    const stats = await fs.stat(backupPath);
    if (stats.size === 0) {
      console.error('Backup file is empty');
      return false;
    }
    
    // For compressed files, try to read the header
    if (backupPath.endsWith('.gz')) {
      const buffer = await fs.readFile(backupPath, { encoding: null });
      // Check gzip magic number
      if (buffer.length < 2 || buffer[0] !== 0x1f || buffer[1] !== 0x8b) {
        console.error('Invalid gzip file format');
        return false;
      }
    }
    
    console.log(`✅ Backup integrity verified: ${backupPath}`);
    return true;
    
  } catch (error) {
    console.error('❌ Backup integrity check failed:', error);
    return false;
  }
}