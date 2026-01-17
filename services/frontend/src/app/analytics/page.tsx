'use client';

import { useState, useEffect } from 'react';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="mt-2 text-gray-600">
            Track content performance, engagement, and asset reuse across your campaigns
          </p>
        </div>
        
        <AnalyticsDashboard />
      </div>
    </div>
  );
}
