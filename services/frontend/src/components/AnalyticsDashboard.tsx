'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';

// Types for analytics data
interface AssetAnalytics {
  asset_id: string;
  view_count: number;
  click_count: number;
  export_count: number;
  share_count: number;
  edit_count: number;
  reuse_count: number;
  engagement_score: number;
  reuse_events: string[];
  last_viewed?: string;
  created_at: string;
}

interface AggregatedAnalytics {
  total_views: number;
  total_clicks: number;
  total_exports: number;
  total_shares: number;
  total_edits: number;
  total_reuses: number;
  unique_users: number;
  avg_engagement_score: number;
  top_assets: AssetAnalytics[];
  analytics_by_type: Record<string, Partial<AssetAnalytics>>;
}

// Filter types
type AssetType = 'poster' | 'social_post' | 'reel' | 'email';
type DateRange = '7d' | '30d' | '90d' | 'all' | 'custom';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AggregatedAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [assetType, setAssetType] = useState<AssetType | 'all'>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Fetch analytics data
  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);

    try {
      const params: any = {};

      // Calculate date range
      if (dateRange !== 'all' && dateRange !== 'custom') {
        const days = parseInt(dateRange.replace('d', ''));
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - days);
        params.start_date = start.toISOString();
        params.end_date = end.toISOString();
      } else if (dateRange === 'custom' && startDate && endDate) {
        params.start_date = new Date(startDate).toISOString();
        params.end_date = new Date(endDate).toISOString();
      }

      // Add asset type filter
      if (assetType !== 'all') {
        params.asset_type = assetType;
      }

      const response = await axios.get(`${API_BASE_URL}/analytics/aggregated`, {
        params,
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      setAnalytics(response.data.data);
    } catch (err: any) {
      console.error('Error fetching analytics:', err);
      setError(err.response?.data?.message || 'Failed to load analytics data');
      
      // Use simulated data as fallback
      setAnalytics(generateSimulatedData());
    } finally {
      setLoading(false);
    }
  };

  // Generate simulated data for demonstration
  const generateSimulatedData = (): AggregatedAnalytics => {
    return {
      total_views: 1247,
      total_clicks: 523,
      total_exports: 89,
      total_shares: 156,
      total_edits: 234,
      total_reuses: 45,
      unique_users: 78,
      avg_engagement_score: 42.5,
      top_assets: [
        {
          asset_id: 'demo-1',
          view_count: 234,
          click_count: 89,
          export_count: 23,
          share_count: 45,
          edit_count: 34,
          reuse_count: 12,
          engagement_score: 68.5,
          reuse_events: ['event-1', 'event-2', 'event-3'],
          created_at: new Date().toISOString(),
        },
        {
          asset_id: 'demo-2',
          view_count: 189,
          click_count: 67,
          export_count: 18,
          share_count: 34,
          edit_count: 28,
          reuse_count: 8,
          engagement_score: 58.2,
          reuse_events: ['event-4', 'event-5'],
          created_at: new Date().toISOString(),
        },
        {
          asset_id: 'demo-3',
          view_count: 156,
          click_count: 54,
          export_count: 15,
          share_count: 28,
          edit_count: 22,
          reuse_count: 6,
          engagement_score: 51.8,
          reuse_events: ['event-6'],
          created_at: new Date().toISOString(),
        },
      ],
      analytics_by_type: {
        poster: {
          view_count: 456,
          click_count: 189,
          engagement_score: 45.2,
        },
        social_post: {
          view_count: 523,
          click_count: 234,
          engagement_score: 52.8,
        },
        reel: {
          view_count: 189,
          click_count: 78,
          engagement_score: 38.5,
        },
        email: {
          view_count: 79,
          click_count: 22,
          engagement_score: 28.3,
        },
      },
    };
  };

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange, assetType, startDate, endDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">No analytics data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Filters</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Date Range Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Date Range
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRange)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {/* Asset Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Content Type
            </label>
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as AssetType | 'all')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All types</option>
              <option value="poster">Posters</option>
              <option value="social_post">Social Posts</option>
              <option value="reel">Reels</option>
              <option value="email">Email</option>
            </select>
          </div>

          {/* Creator Filter Placeholder */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Creator
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled
            >
              <option>All creators</option>
            </select>
          </div>
        </div>

        {/* Custom Date Range */}
        {dateRange === 'custom' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Views"
          value={analytics.total_views}
          icon="👁️"
          color="blue"
        />
        <MetricCard
          title="Total Clicks"
          value={analytics.total_clicks}
          icon="🖱️"
          color="green"
        />
        <MetricCard
          title="Total Exports"
          value={analytics.total_exports}
          icon="📥"
          color="purple"
        />
        <MetricCard
          title="Asset Reuses"
          value={analytics.total_reuses}
          icon="🔄"
          color="orange"
        />
      </div>

      {/* Engagement Overview */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Engagement Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sm text-gray-600">Average Engagement Score</p>
            <p className="text-3xl font-bold text-blue-600">
              {analytics.avg_engagement_score.toFixed(1)}
            </p>
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full"
                style={{ width: `${analytics.avg_engagement_score}%` }}
              ></div>
            </div>
          </div>
          <div>
            <p className="text-sm text-gray-600">Unique Users</p>
            <p className="text-3xl font-bold text-green-600">{analytics.unique_users}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Total Interactions</p>
            <p className="text-3xl font-bold text-purple-600">
              {analytics.total_views +
                analytics.total_clicks +
                analytics.total_exports +
                analytics.total_shares}
            </p>
          </div>
        </div>
      </div>

      {/* Top Performing Assets */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Top Performing Assets</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Asset ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Views
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Clicks
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Exports
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Reuses
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Engagement
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {analytics.top_assets.map((asset, index) => (
                <tr key={asset.asset_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    #{index + 1} {asset.asset_id.substring(0, 8)}...
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {asset.view_count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {asset.click_count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {asset.export_count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {asset.reuse_count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <span className="text-sm font-medium text-gray-900 mr-2">
                        {asset.engagement_score.toFixed(1)}
                      </span>
                      <div className="w-16 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${asset.engagement_score}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analytics by Type */}
      {Object.keys(analytics.analytics_by_type).length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Performance by Content Type</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(analytics.analytics_by_type).map(([type, data]) => (
              <div key={type} className="border border-gray-200 rounded-lg p-4">
                <h3 className="text-sm font-medium text-gray-700 capitalize mb-2">
                  {type.replace('_', ' ')}
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Views:</span>
                    <span className="font-medium">{data.view_count || 0}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Clicks:</span>
                    <span className="font-medium">{data.click_count || 0}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Engagement:</span>
                    <span className="font-medium">
                      {(data.engagement_score || 0).toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Demo Notice */}
      {error && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-yellow-400"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                Displaying Simulated Data
              </h3>
              <p className="mt-1 text-sm text-yellow-700">
                Real analytics data is unavailable. Showing simulated metrics for demonstration
                purposes.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Metric Card Component
interface MetricCardProps {
  title: string;
  value: number;
  icon: string;
  color: 'blue' | 'green' | 'purple' | 'orange';
}

function MetricCard({ title, value, icon, color }: MetricCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value.toLocaleString()}</p>
        </div>
        <div className={`text-3xl ${colorClasses[color]} p-3 rounded-lg`}>{icon}</div>
      </div>
    </div>
  );
}
