/**
 * Network Monitor Utility
 * Monitors network conditions and provides adaptive UI recommendations
 */

export type NetworkQuality = 'high' | 'medium' | 'low' | 'offline';

export interface NetworkStatus {
  quality: NetworkQuality;
  effectiveType: string;
  downlink: number;
  rtt: number;
  saveData: boolean;
  online: boolean;
}

export class NetworkMonitor {
  private static instance: NetworkMonitor;
  private listeners: Set<(status: NetworkStatus) => void> = new Set();
  private currentStatus: NetworkStatus;

  private constructor() {
    this.currentStatus = this.getNetworkStatus();
    this.setupListeners();
  }

  static getInstance(): NetworkMonitor {
    if (!NetworkMonitor.instance) {
      NetworkMonitor.instance = new NetworkMonitor();
    }
    return NetworkMonitor.instance;
  }

  /**
   * Get current network status
   */
  private getNetworkStatus(): NetworkStatus {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

    // Check if Network Information API is available
    const connection = (navigator as any).connection || 
                      (navigator as any).mozConnection || 
                      (navigator as any).webkitConnection;

    if (connection) {
      const effectiveType = connection.effectiveType || '4g';
      const downlink = connection.downlink || 10;
      const rtt = connection.rtt || 50;
      const saveData = connection.saveData || false;

      let quality: NetworkQuality = 'high';
      
      if (!online) {
        quality = 'offline';
      } else if (effectiveType === 'slow-2g' || effectiveType === '2g' || saveData) {
        quality = 'low';
      } else if (effectiveType === '3g' || rtt > 300 || downlink < 1) {
        quality = 'medium';
      }

      return {
        quality,
        effectiveType,
        downlink,
        rtt,
        saveData,
        online,
      };
    }

    // Fallback if Network Information API is not available
    return {
      quality: online ? 'high' : 'offline',
      effectiveType: 'unknown',
      downlink: 10,
      rtt: 50,
      saveData: false,
      online,
    };
  }

  /**
   * Setup event listeners for network changes
   */
  private setupListeners(): void {
    if (typeof window === 'undefined') return;

    // Listen for online/offline events
    window.addEventListener('online', () => this.updateStatus());
    window.addEventListener('offline', () => this.updateStatus());

    // Listen for connection changes
    const connection = (navigator as any).connection || 
                      (navigator as any).mozConnection || 
                      (navigator as any).webkitConnection;

    if (connection) {
      connection.addEventListener('change', () => this.updateStatus());
    }
  }

  /**
   * Update network status and notify listeners
   */
  private updateStatus(): void {
    const newStatus = this.getNetworkStatus();
    const qualityChanged = newStatus.quality !== this.currentStatus.quality;
    
    this.currentStatus = newStatus;

    if (qualityChanged) {
      this.notifyListeners();
    }
  }

  /**
   * Notify all listeners of status change
   */
  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.currentStatus));
  }

  /**
   * Subscribe to network status changes
   */
  subscribe(listener: (status: NetworkStatus) => void): () => void {
    this.listeners.add(listener);
    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Get current network status
   */
  getStatus(): NetworkStatus {
    return this.currentStatus;
  }

  /**
   * Check if network quality is good enough for operation
   */
  isQualitySufficient(minQuality: NetworkQuality = 'medium'): boolean {
    const qualityLevels: NetworkQuality[] = ['offline', 'low', 'medium', 'high'];
    const currentLevel = qualityLevels.indexOf(this.currentStatus.quality);
    const requiredLevel = qualityLevels.indexOf(minQuality);
    return currentLevel >= requiredLevel;
  }

  /**
   * Get recommended image quality based on network
   */
  getRecommendedImageQuality(): 'low' | 'medium' | 'high' {
    switch (this.currentStatus.quality) {
      case 'high':
        return 'high';
      case 'medium':
        return 'medium';
      case 'low':
      case 'offline':
        return 'low';
    }
  }

  /**
   * Should enable data saving features
   */
  shouldSaveData(): boolean {
    return this.currentStatus.saveData || 
           this.currentStatus.quality === 'low' ||
           this.currentStatus.quality === 'offline';
  }
}

export const networkMonitor = NetworkMonitor.getInstance();
