'use client';

import React, { useState } from 'react';
import VoiceInput from '../../components/VoiceInput';

interface EventDetails {
  title?: string;
  date?: Date;
  venue?: string;
  theme?: string;
  description?: string;
}

export default function VoiceDemoPage() {
  const [transcription, setTranscription] = useState('');
  const [extractedData, setExtractedData] = useState<EventDetails | null>(null);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleTranscription = async (newTranscription: string) => {
    setTranscription(newTranscription);
    setError('');
    
    // In a real implementation, you would call the backend API
    // For demo purposes, we'll do simple client-side extraction
    await extractEventDetails(newTranscription);
  };

  const handleError = (errorMessage: string) => {
    setError(errorMessage);
  };

  // Simple client-side event detail extraction for demo
  const extractEventDetails = async (text: string) => {
    setIsProcessing(true);
    
    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const details: EventDetails = {};
      
      // Extract title
      const titleMatch = text.match(/(?:event called|hosting|organizing)\s+([^,\.]+)/i);
      if (titleMatch) {
        details.title = titleMatch[1].trim();
      }
      
      // Extract date
      const dateMatch = text.match(/(?:on|date)\s+(\w+\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)/i);
      if (dateMatch) {
        try {
          details.date = new Date(dateMatch[1]);
        } catch (e) {
          // Ignore date parsing errors
        }
      }
      
      // Extract venue
      const venueMatch = text.match(/(?:at|venue|location|held at)\s+([^,\.]+)/i);
      if (venueMatch) {
        details.venue = venueMatch[1].trim();
      }
      
      // Extract theme
      const themeMatch = text.match(/(?:theme|style|type)\s+(?:is|will be)\s+([^,\.]+)/i);
      if (themeMatch) {
        details.theme = themeMatch[1].trim();
      }
      
      // Use full text as description if we have some content
      if (text.length > 10) {
        details.description = text;
      }
      
      setExtractedData(details);
    } catch (err) {
      setError('Failed to extract event details');
    } finally {
      setIsProcessing(false);
    }
  };

  const clearAll = () => {
    setTranscription('');
    setExtractedData(null);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Voice Input Demo
            </h1>
            <p className="text-gray-600">
              Test the Web Speech API integration for creating content briefs from voice input.
              Speak about your event and watch as the system extracts structured information.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center">
                <svg className="w-5 h-5 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="text-red-800">{error}</span>
              </div>
            </div>
          )}

          <div className="space-y-8">
            {/* Voice Input Section */}
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Voice Input
              </h2>
              <VoiceInput
                onTranscription={handleTranscription}
                onError={handleError}
                className="border border-gray-200 rounded-lg p-4"
              />
            </div>

            {/* Transcription Section */}
            {transcription && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  Transcription
                </h2>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-900 whitespace-pre-wrap">{transcription}</p>
                </div>
              </div>
            )}

            {/* Processing Indicator */}
            {isProcessing && (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center space-x-3">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <span className="text-gray-600">Extracting event details...</span>
                </div>
              </div>
            )}

            {/* Extracted Data Section */}
            {extractedData && !isProcessing && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  Extracted Event Details
                </h2>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {extractedData.title && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Event Title
                        </label>
                        <p className="text-gray-900">{extractedData.title}</p>
                      </div>
                    )}
                    
                    {extractedData.date && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Date
                        </label>
                        <p className="text-gray-900">
                          {extractedData.date.toLocaleDateString()}
                        </p>
                      </div>
                    )}
                    
                    {extractedData.venue && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Venue
                        </label>
                        <p className="text-gray-900">{extractedData.venue}</p>
                      </div>
                    )}
                    
                    {extractedData.theme && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Theme
                        </label>
                        <p className="text-gray-900">{extractedData.theme}</p>
                      </div>
                    )}
                  </div>
                  
                  {extractedData.description && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Full Description
                      </label>
                      <p className="text-gray-900 text-sm">{extractedData.description}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            {(transcription || extractedData) && (
              <div className="flex justify-between items-center pt-6 border-t border-gray-200">
                <button
                  onClick={clearAll}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Clear All
                </button>
                
                {extractedData && (
                  <button
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    onClick={() => {
                      // In a real app, this would create a content brief
                      alert('In a real implementation, this would create a content brief with the extracted data!');
                    }}
                  >
                    Create Content Brief
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Example Phrases */}
          <div className="mt-12 pt-8 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Example Phrases to Try
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-700">
                  "We're organizing a spring fundraising gala event called Spring Bloom Gala. 
                  It's happening on March 15th at the University Ballroom. The theme is elegant 
                  spring garden party and we're expecting about 200 students and faculty members."
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-700">
                  "Our club is hosting a tech workshop on coding bootcamp basics. The event is 
                  scheduled for next Friday at the Computer Science building room 101. We want 
                  to target first and second year students interested in programming."
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}