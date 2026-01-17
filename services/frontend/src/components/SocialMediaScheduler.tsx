'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';

export interface SocialMediaPlatform {
  id: string;
  name: string;
  display_name: string;
  max_characters?: number;
  supported_formats: string[];
  aspect_ratios: { width: number; height: number; name: string }[];
}

export interface ScheduledPost {
  id: string;
  platform: string;
  scheduled_time: string;
  caption: string;
  hashtags: string[];
  status: 'scheduled' | 'published' | 'failed' | 'cancelled';
  created_at: string;
  published_at?: string;
  error_message?: string;
  engagement_stats?: {
    likes: number;
    shares: number;
    comments: number;
    views: number;
  };
}

interface SocialMediaSchedulerProps {
  assetId: string;
  assetType: string;
  onScheduleComplete?: (result: any) => void;
}

const SocialMediaScheduler: React.FC<SocialMediaSchedulerProps> = ({ 
  assetId, 
  assetType, 
  onScheduleComplete 
}) => {
  const [platforms, setPlatforms] = useState<SocialMediaPlatform[]>([]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [scheduledTime, setScheduledTime] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [autoOptimize, setAutoOptimize] = useState(true);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'schedule' | 'queue' | 'history'>('schedule');
  const [scheduleProgress, setScheduleProgress] = useState<string>('');

  useEffect(() => {
    loadPlatforms();
    loadRecommendations();
    loadScheduledPosts();
    
    // Set default scheduled time to 1 hour from now
    const defaultTime = new Date();
    defaultTime.setHours(defaultTime.getHours() + 1);
    setScheduledTime(defaultTime.toISOString().slice(0, 16));
  }, [assetId]);

  const loadPlatforms = async () => {
    try {
      const response = await axios.get('/api/v1/social-media/platforms');
      setPlatforms(response.data.platforms);
    } catch (error) {
      console.error('Failed to load platforms:', error);
    }
  };

  const loadRecommendations = async () => {
    try {
      const response = await axios.get(`/api/v1/assets/${assetId}/social-media/recommendations`);
      setRecommendations(response.data.recommendations);
      
      // Auto-select top 3 recommended platforms
      const topPlatforms = response.data.recommendations
        .slice(0, 3)
        .map((rec: any) => rec.platform.id);
      setSelectedPlatforms(topPlatforms);
    } catch (error) {
      console.error('Failed to load recommendations:', error);
    }
  };

  const loadScheduledPosts = async () => {
    try {
      const response = await axios.get(`/api/v1/assets/${assetId}/social-media/scheduled`);
      setScheduledPosts(response.data.scheduled_posts);
    } catch (error) {
      console.error('Failed to load scheduled posts:', error);
    }
  };

  const handlePlatformToggle = (platformId: string) => {
    setSelectedPlatforms(prev => 
      prev.includes(platformId)
        ? prev.filter(id => id !== platformId)
        : [...prev, platformId]
    );
  };

  const handleSchedule = async () => {
    if (selectedPlatforms.length === 0) {
      setScheduleProgress('Please select at least one platform');
      return;
    }

    if (!caption.trim()) {
      setScheduleProgress('Please enter a caption');
      return;
    }

    setIsScheduling(true);
    setScheduleProgress('Scheduling posts...');

    try {
      const hashtagArray = hashtags
        .split(/[,\s]+/)
        .filter(tag => tag.trim())
        .map(tag => tag.startsWith('#') ? tag : `#${tag}`);

      const schedules = selectedPlatforms.map(platform => ({
        platform,
        scheduled_time: scheduledTime,
        caption,
        hashtags: hashtagArray,
        auto_optimize: autoOptimize
      }));

      const response = await axios.post(`/api/v1/assets/${assetId}/social-media/schedule/batch`, {
        schedules
      });

      if (response.data.success) {
        setScheduleProgress(`Successfully scheduled ${response.data.successful_schedules}/${response.data.total_schedules} posts!`);
        
        // Refresh scheduled posts
        await loadScheduledPosts();
        
        // Clear form
        setCaption('');
        setHashtags('');
        setSelectedPlatforms([]);
        
        if (onScheduleComplete) {
          onScheduleComplete(response.data);
        }
        
        setTimeout(() => setScheduleProgress(''), 3000);
      } else {
        setScheduleProgress('Some posts failed to schedule. Check the queue for details.');
      }
    } catch (error) {
      console.error('Scheduling failed:', error);
      setScheduleProgress('Scheduling failed. Please check your inputs and try again.');
    } finally {
      setIsScheduling(false);
    }
  };

  const handleCancelPost = async (postId: string) => {
    try {
      await axios.delete(`/api/v1/social-media/scheduled/${postId}`);
      await loadScheduledPosts();
    } catch (error) {
      console.error('Failed to cancel post:', error);
    }
  };

  const getPlatformIcon = (platformId: string): string => {
    const icons: Record<string, string> = {
      instagram: '📷',
      facebook: '👥',
      twitter: '🐦',
      linkedin: '💼',
      tiktok: '🎵'
    };
    return icons[platformId] || '📱';
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'scheduled': return 'text-blue-600 bg-blue-100';
      case 'published': return 'text-green-600 bg-green-100';
      case 'failed': return 'text-red-600 bg-red-100';
      case 'cancelled': return 'text-gray-600 bg-gray-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const formatDateTime = (dateString: string): string => {
    return new Date(dateString).toLocaleString();
  };

  const getCharacterCount = (text: string, platformId: string): { count: number; limit?: number; isOver: boolean } => {
    const platform = platforms.find(p => p.id === platformId);
    const count = text.length;
    const limit = platform?.max_characters;
    const isOver = limit ? count > limit : false;
    
    return { count, limit, isOver };
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-semibold mb-4">Social Media Scheduler</h3>
      
      {/* Tab Navigation */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          onClick={() => setActiveTab('schedule')}
          className={`py-2 px-4 font-medium text-sm ${
            activeTab === 'schedule'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Schedule New
        </button>
        <button
          onClick={() => setActiveTab('queue')}
          className={`py-2 px-4 font-medium text-sm ${
            activeTab === 'queue'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Scheduled Posts ({scheduledPosts.filter(p => p.status === 'scheduled').length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`py-2 px-4 font-medium text-sm ${
            activeTab === 'history'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          History
        </button>
      </div>

      {/* Schedule New Tab */}
      {activeTab === 'schedule' && (
        <div>
          {/* Platform Recommendations */}
          {recommendations.length > 0 && (
            <div className="mb-6">
              <h4 className="text-md font-medium mb-3">Recommended Platforms</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recommendations.slice(0, 4).map((rec) => (
                  <div
                    key={rec.platform.id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedPlatforms.includes(rec.platform.id)
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => handlePlatformToggle(rec.platform.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <span className="text-lg mr-2">{getPlatformIcon(rec.platform.id)}</span>
                        <span className="font-medium">{rec.platform.display_name}</span>
                      </div>
                      <div className="text-sm text-gray-500">
                        Score: {rec.compatibility_score}
                      </div>
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                      {rec.reasons.slice(0, 2).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Platforms */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Platforms
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {platforms.map(platform => (
                <label key={platform.id} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectedPlatforms.includes(platform.id)}
                    onChange={() => handlePlatformToggle(platform.id)}
                    className="mr-2"
                  />
                  <span className="text-lg mr-1">{getPlatformIcon(platform.id)}</span>
                  <span className="text-sm">{platform.display_name}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Scheduled Time */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Scheduled Time
            </label>
            <input
              type="datetime-local"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Caption */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Caption
            </label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your post caption..."
              rows={4}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            
            {/* Character count for selected platforms */}
            {selectedPlatforms.length > 0 && caption && (
              <div className="mt-2 text-xs">
                {selectedPlatforms.map(platformId => {
                  const charInfo = getCharacterCount(caption, platformId);
                  const platform = platforms.find(p => p.id === platformId);
                  return (
                    <div key={platformId} className={`inline-block mr-4 ${charInfo.isOver ? 'text-red-600' : 'text-gray-600'}`}>
                      {platform?.display_name}: {charInfo.count}{charInfo.limit && `/${charInfo.limit}`}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hashtags */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Hashtags (comma or space separated)
            </label>
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#event #campus #university"
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Auto Optimize */}
          <div className="mb-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={autoOptimize}
                onChange={(e) => setAutoOptimize(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">
                Auto-optimize for each platform
              </span>
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Automatically adjust caption length and hashtag count for each platform's best practices
            </p>
          </div>

          {/* Schedule Progress */}
          {scheduleProgress && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
              <p className="text-sm text-blue-800">{scheduleProgress}</p>
            </div>
          )}

          {/* Schedule Button */}
          <button
            onClick={handleSchedule}
            disabled={isScheduling || selectedPlatforms.length === 0}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isScheduling ? 'Scheduling...' : `Schedule to ${selectedPlatforms.length} Platform${selectedPlatforms.length !== 1 ? 's' : ''}`}
          </button>
        </div>
      )}

      {/* Scheduled Posts Tab */}
      {activeTab === 'queue' && (
        <div>
          <h4 className="text-md font-medium mb-3">Upcoming Posts</h4>
          {scheduledPosts.filter(post => post.status === 'scheduled').length === 0 ? (
            <p className="text-gray-500 text-center py-8">No posts scheduled</p>
          ) : (
            <div className="space-y-3">
              {scheduledPosts
                .filter(post => post.status === 'scheduled')
                .map(post => (
                  <div key={post.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <span className="text-lg mr-2">{getPlatformIcon(post.platform)}</span>
                          <span className="font-medium capitalize">{post.platform}</span>
                          <span className={`ml-2 px-2 py-1 rounded-full text-xs ${getStatusColor(post.status)}`}>
                            {post.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          {formatDateTime(post.scheduled_time)}
                        </p>
                        <p className="text-sm">
                          {post.caption.length > 100 ? `${post.caption.substring(0, 100)}...` : post.caption}
                        </p>
                        {post.hashtags.length > 0 && (
                          <p className="text-xs text-blue-600 mt-1">
                            {post.hashtags.join(' ')}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleCancelPost(post.id)}
                        className="ml-4 text-red-600 hover:text-red-800 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div>
          <h4 className="text-md font-medium mb-3">Post History</h4>
          {scheduledPosts.filter(post => post.status !== 'scheduled').length === 0 ? (
            <p className="text-gray-500 text-center py-8">No post history</p>
          ) : (
            <div className="space-y-3">
              {scheduledPosts
                .filter(post => post.status !== 'scheduled')
                .map(post => (
                  <div key={post.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <span className="text-lg mr-2">{getPlatformIcon(post.platform)}</span>
                          <span className="font-medium capitalize">{post.platform}</span>
                          <span className={`ml-2 px-2 py-1 rounded-full text-xs ${getStatusColor(post.status)}`}>
                            {post.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          {post.published_at ? `Published: ${formatDateTime(post.published_at)}` : 
                           `Scheduled: ${formatDateTime(post.scheduled_time)}`}
                        </p>
                        <p className="text-sm">
                          {post.caption.length > 100 ? `${post.caption.substring(0, 100)}...` : post.caption}
                        </p>
                        {post.error_message && (
                          <p className="text-xs text-red-600 mt-1">
                            Error: {post.error_message}
                          </p>
                        )}
                        {post.engagement_stats && (
                          <div className="flex space-x-4 mt-2 text-xs text-gray-600">
                            <span>👍 {post.engagement_stats.likes}</span>
                            <span>🔄 {post.engagement_stats.shares}</span>
                            <span>💬 {post.engagement_stats.comments}</span>
                            <span>👁️ {post.engagement_stats.views}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SocialMediaScheduler;