/**
 * Adaptive UI Hook
 * Provides network-aware UI recommendations
 */

'use client';

import { useState, useEffect } from 'react';
import { networkMonitor, NetworkStatus, NetworkQuality } from '@/utils/networkMonitor';

export interface AdaptiveUIConfig {
  enableAnimations: boolean;
  enableAutoplay: boolean;
  imageQuality: 'low' | 'medium' | 'high';
  enablePrefetch: boolean;
  maxConcurrentRequests: number;
  showDataSavingBanner: boolean;
}

export function useAdaptiveUI() {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(
    networkMonitor.getStatus()
  );

  useEffect(() => {
    const unsubscribe = networkMonitor.subscribe((status) => {
      setNetworkStatus(status);
    });

    return unsubscribe;
  }, []);

  const getUIConfig = (): AdaptiveUIConfig => {
    const quality = networkStatus.quality;

    switch (quality) {
      case 'high':
        return {
          enableAnimations: true,
          enableAutoplay: true,
          imageQuality: 'high',
          enablePrefetch: true,
          maxConcurrentRequests: 6,
          showDataSavingBanner: false,
        };

      case 'medium':
        return {
          enableAnimations: true,
          enableAutoplay: false,
          imageQuality: 'medium',
          enablePrefetch: false,
          maxConcurrentRequests: 3,
          showDataSavingBanner: false,
        };

      case 'low':
        return {
          enableAnimations: false,
          enableAutoplay: false,
          imageQuality: 'low',
          enablePrefetch: false,
          maxConcurrentRequests: 2,
          showDataSavingBanner: true,
        };

      case 'offline':
        return {
          enableAnimations: false,
          enableAutoplay: false,
          imageQuality: 'low',
          enablePrefetch: false,
          maxConcurrentRequests: 0,
          showDataSavingBanner: true,
        };
    }
  };

  return {
    networkStatus,
    config: getUIConfig(),
    isOnline: networkStatus.online,
    quality: networkStatus.quality,
    shouldSaveData: networkMonitor.shouldSaveData(),
  };
}
