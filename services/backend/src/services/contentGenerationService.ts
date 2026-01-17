import { aiService, TextGenerationRequest, ImageGenerationRequest } from './aiService';
import { storyboardService } from './storyboardService';
import { ContentBrief, AssetType, BriefStatus } from '../models/ContentBrief';
import { CreativePack, PackStatus, GenerationMetadata } from '../models/CreativePack';
import { Asset, AssetStatus, ExportFormat } from '../models/Asset';

// Content generation request interface
export interface ContentGenerationRequest {
  briefId: string;
  mode?: 'lightweight' | 'cloud-quality';
  priority?: 'low' | 'normal' | 'high';
}

// Asset generation result interface
export interface AssetGenerationResult {
  type: AssetType;
  name: string;
  contentData: Record<string, any>;
  dimensions?: { width: number; height: number };
  metadata: Record<string, any>;
}

// Generation progress callback
export type GenerationProgressCallback = (progress: {
  briefId: string;
  packId: string;
  completedAssets: number;
  totalAssets: number;
  currentAsset?: string;
  error?: string;
}) => void;

// Content Generation Service
export class ContentGenerationService {
  private progressCallbacks: Map<string, GenerationProgressCallback> = new Map();

  // Register progress callback for a brief
  public onProgress(briefId: string, callback: GenerationProgressCallback): void {
    this.progressCallbacks.set(briefId, callback);
  }

  // Remove progress callback
  public removeProgressCallback(briefId: string): void {
    this.progressCallbacks.delete(briefId);
  }

  // Generate complete creative pack from brief
  public async generateCreativePack(request: ContentGenerationRequest): Promise<CreativePack> {
    const brief = await ContentBrief.findByPk(request.briefId);
    if (!brief) {
      throw new Error(`Content brief not found: ${request.briefId}`);
    }

    // Update brief status to processing
    await brief.updateStatus(BriefStatus.PROCESSING);

    try {
      // Create creative pack
      const pack = await CreativePack.create({
        brief_id: brief.id,
        name: `${brief.title} - Creative Pack`,
        description: `Generated assets for ${brief.event_details.title}`,
        total_assets: brief.output_types.length,
        generation_metadata: {
          ai_model_version: request.mode || 'cloud-quality',
          started_at: new Date().toISOString()
        }
      });

      // Generate assets for each requested type
      const generationPromises = brief.output_types.map(async (assetType, index) => {
        try {
          this.notifyProgress(brief.id, pack.id, index, brief.output_types.length, `Generating ${assetType}`);
          
          const assetResult = await this.generateAsset(brief, assetType, request.mode);
          
          const asset = await Asset.create({
            pack_id: pack.id,
            type: assetType,
            name: assetResult.name,
            description: `Generated ${assetType} for ${brief.event_details.title}`,
            content_data: assetResult.contentData,
            dimensions: assetResult.dimensions,
            metadata: assetResult.metadata,
            status: AssetStatus.DRAFT
          });

          await pack.updateProgress(index + 1);
          this.notifyProgress(brief.id, pack.id, index + 1, brief.output_types.length);
          
          return asset;
        } catch (error: any) {
          console.error(`Failed to generate ${assetType}:`, error);
          this.notifyProgress(brief.id, pack.id, index, brief.output_types.length, undefined, error.message);
          throw error;
        }
      });

      // Wait for all assets to be generated
      await Promise.all(generationPromises);

      // Update pack metadata with completion info
      await pack.updateMetadata({
        ai_model_version: new Date().toISOString(),
        generation_time_ms: Date.now() - new Date(pack.created_at).getTime()
      });

      // Update brief status to completed
      await brief.updateStatus(BriefStatus.COMPLETED);

      return pack;

    } catch (error: any) {
      console.error('Creative pack generation failed:', error);
      
      // Update brief status to failed
      await brief.updateStatus(BriefStatus.FAILED, { error: error.message });
      
      // Try to update pack status if it exists
      try {
        const pack = await CreativePack.findOne({ where: { brief_id: brief.id } });
        if (pack) {
          await pack.markAsFailed(error.message);
        }
      } catch (updateError) {
        console.error('Failed to update pack status:', updateError);
      }

      throw error;
    } finally {
      this.removeProgressCallback(brief.id);
    }
  }

  // Generate individual asset based on type with error handling and retries
  private async generateAsset(
    brief: ContentBrief, 
    assetType: AssetType, 
    mode: 'lightweight' | 'cloud-quality' = 'cloud-quality'
  ): Promise<AssetGenerationResult> {
    const maxRetries = 3;
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        switch (assetType) {
          case AssetType.POSTER:
            return await this.generatePoster(brief, mode);
          case AssetType.SOCIAL_POST:
            return await this.generateSocialPost(brief, mode);
          case AssetType.REEL:
            return await this.generateReel(brief, mode);
          case AssetType.EMAIL_COPY:
            return await this.generateEmailCopy(brief, mode);
          default:
            throw new Error(`Unsupported asset type: ${assetType}`);
        }
      } catch (error: any) {
        lastError = error;
        console.error(`Asset generation attempt ${attempt} failed for ${assetType}:`, error);

        // If this is the last attempt or a non-retryable error, try fallback
        if (attempt === maxRetries || !this.isRetryableError(error)) {
          console.log(`Attempting fallback generation for ${assetType}`);
          return await this.generateFallbackAsset(brief, assetType, mode, error);
        }

        // Wait before retry with exponential backoff
        const delayMs = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // This should never be reached, but just in case
    throw lastError!;
  }

  // Check if error is retryable
  private isRetryableError(error: any): boolean {
    // Network errors, timeouts, and rate limits are retryable
    if (error.code === 'ECONNRESET' || 
        error.code === 'ETIMEDOUT' || 
        error.message?.includes('timeout') ||
        error.message?.includes('rate limit')) {
      return true;
    }

    // OpenAI specific retryable errors
    if (error.status && [429, 500, 502, 503, 504].includes(error.status)) {
      return true;
    }

    return false;
  }

  // Generate fallback asset when all retries fail
  private async generateFallbackAsset(
    brief: ContentBrief, 
    assetType: AssetType, 
    mode: string,
    originalError: Error
  ): Promise<AssetGenerationResult> {
    console.log(`Generating fallback ${assetType} due to error:`, originalError.message);
    
    const eventDetails = brief.event_details;
    const fallbackImageUrl = `https://via.placeholder.com/1024x1024/4F46E5/FFFFFF?text=${encodeURIComponent(eventDetails.title)}`;

    switch (assetType) {
      case AssetType.POSTER:
        return {
          type: AssetType.POSTER,
          name: `${eventDetails.title} - Poster (Fallback)`,
          contentData: {
            title: eventDetails.title,
            subtitle: `Join us for ${eventDetails.title}`,
            date: eventDetails.date,
            venue: eventDetails.venue,
            imageUrl: fallbackImageUrl,
            layout: 'poster-standard',
            textElements: [
              { type: 'title', content: eventDetails.title, style: 'heading-large' },
              { type: 'subtitle', content: `Join us for ${eventDetails.title}`, style: 'body-medium' },
              { type: 'date', content: new Date(eventDetails.date).toLocaleDateString(), style: 'accent' },
              { type: 'venue', content: eventDetails.venue, style: 'body-small' }
            ]
          },
          dimensions: { width: 1024, height: 1792 },
          metadata: {
            generationMode: mode,
            fallbackUsed: true,
            originalError: originalError.message,
            aiModel: 'fallback-v1'
          }
        };

      case AssetType.SOCIAL_POST:
        return {
          type: AssetType.SOCIAL_POST,
          name: `${eventDetails.title} - Social Post (Fallback)`,
          contentData: {
            caption: `🎉 Don't miss ${eventDetails.title}! Join us at ${eventDetails.venue} on ${new Date(eventDetails.date).toLocaleDateString()}`,
            hashtags: this.generateHashtags(brief),
            imageUrl: fallbackImageUrl,
            layout: 'social-square',
            textElements: [
              { type: 'caption', content: `🎉 Don't miss ${eventDetails.title}!`, style: 'social-caption' },
              { type: 'hashtags', content: this.generateHashtags(brief).join(' '), style: 'hashtags' }
            ]
          },
          dimensions: { width: 1024, height: 1024 },
          metadata: {
            generationMode: mode,
            fallbackUsed: true,
            originalError: originalError.message,
            aiModel: 'fallback-v1'
          }
        };

      case AssetType.REEL:
        return await this.generateFallbackReel(brief, mode);

      case AssetType.EMAIL_COPY:
        return {
          type: AssetType.EMAIL_COPY,
          name: `${eventDetails.title} - Email (Fallback)`,
          contentData: {
            subject: `Don't miss: ${eventDetails.title}`,
            body: `We're excited to invite you to ${eventDetails.title}!\n\nJoin us for an amazing event that you won't want to miss.\n\nEvent Details:\n${this.formatEventDetails(eventDetails)}\n\nWe look forward to seeing you there!`,
            preheader: `Join us for ${eventDetails.title}`,
            layout: 'email-standard',
            sections: [
              { type: 'header', content: `Don't miss: ${eventDetails.title}` },
              { type: 'body', content: `Join us for an amazing event!` },
              { type: 'details', content: this.formatEventDetails(eventDetails) },
              { type: 'cta', content: 'Register Now' }
            ]
          },
          metadata: {
            generationMode: mode,
            fallbackUsed: true,
            originalError: originalError.message,
            aiModel: 'fallback-v1'
          }
        };

      default:
        throw new Error(`Cannot generate fallback for unsupported asset type: ${assetType}`);
    }
  }

  // Generate poster asset
  private async generatePoster(brief: ContentBrief, mode: string): Promise<AssetGenerationResult> {
    const eventDetails = brief.event_details;
    
    // Generate poster text content
    const textPrompt = this.buildTextPrompt(brief, 'poster');
    const textResponse = await aiService.generateText({
      prompt: textPrompt,
      maxTokens: 200,
      temperature: 0.7
    });

    // Generate poster image
    const imagePrompt = this.buildImagePrompt(brief, 'poster');
    const imageResponse = await aiService.generateImage({
      prompt: imagePrompt,
      size: '1024x1792', // Portrait poster format
      quality: mode === 'cloud-quality' ? 'hd' : 'standard'
    });

    return {
      type: AssetType.POSTER,
      name: `${eventDetails.title} - Poster`,
      contentData: {
        title: eventDetails.title,
        subtitle: textResponse.text,
        date: eventDetails.date,
        venue: eventDetails.venue,
        imageUrl: imageResponse.imageUrl,
        layout: 'poster-standard',
        textElements: [
          { type: 'title', content: eventDetails.title, style: 'heading-large' },
          { type: 'subtitle', content: textResponse.text, style: 'body-medium' },
          { type: 'date', content: new Date(eventDetails.date).toLocaleDateString(), style: 'accent' },
          { type: 'venue', content: eventDetails.venue, style: 'body-small' }
        ]
      },
      dimensions: { width: 1024, height: 1792 },
      metadata: {
        generationMode: mode,
        aiModel: textResponse.model,
        imageModel: imageResponse.model,
        generationTime: textResponse.generationTimeMs + imageResponse.generationTimeMs
      }
    };
  }

  // Generate social post asset
  private async generateSocialPost(brief: ContentBrief, mode: string): Promise<AssetGenerationResult> {
    const eventDetails = brief.event_details;
    
    // Generate social media caption
    const textPrompt = this.buildTextPrompt(brief, 'social_post');
    const textResponse = await aiService.generateText({
      prompt: textPrompt,
      maxTokens: 150,
      temperature: 0.8
    });

    // Generate social media image
    const imagePrompt = this.buildImagePrompt(brief, 'social_post');
    const imageResponse = await aiService.generateImage({
      prompt: imagePrompt,
      size: '1024x1024', // Square format for social media
      quality: mode === 'cloud-quality' ? 'hd' : 'standard'
    });

    return {
      type: AssetType.SOCIAL_POST,
      name: `${eventDetails.title} - Social Post`,
      contentData: {
        caption: textResponse.text,
        hashtags: this.generateHashtags(brief),
        imageUrl: imageResponse.imageUrl,
        layout: 'social-square',
        textElements: [
          { type: 'caption', content: textResponse.text, style: 'social-caption' },
          { type: 'hashtags', content: this.generateHashtags(brief).join(' '), style: 'hashtags' }
        ]
      },
      dimensions: { width: 1024, height: 1024 },
      metadata: {
        generationMode: mode,
        aiModel: textResponse.model,
        imageModel: imageResponse.model,
        platform: 'instagram',
        generationTime: textResponse.generationTimeMs + imageResponse.generationTimeMs
      }
    };
  }

  // Generate reel/video storyboard
  private async generateReel(brief: ContentBrief, mode: string): Promise<AssetGenerationResult> {
    const eventDetails = brief.event_details;
    
    try {
      // Generate comprehensive storyboard using storyboard service
      const storyboard = await storyboardService.generateStoryboard({
        brief,
        duration: 30, // Default 30 seconds
        style: this.getVideoStyle(brief.theme),
        platform: 'instagram' // Default to Instagram Reels
      });

      // Generate thumbnail image
      const imagePrompt = this.buildImagePrompt(brief, 'reel');
      const imageResponse = await aiService.generateImage({
        prompt: imagePrompt,
        size: '1024x1792', // Vertical video format
        quality: mode === 'cloud-quality' ? 'hd' : 'standard'
      });

      return {
        type: AssetType.REEL,
        name: `${eventDetails.title} - Reel`,
        contentData: {
          storyboard: storyboard.scenes,
          thumbnailUrl: imageResponse.imageUrl,
          duration: storyboard.totalDuration,
          sceneCount: storyboard.scenes.length,
          layout: 'reel-vertical',
          exportFormats: ['mp4', 'json'],
          scenes: storyboard.scenes.map(scene => ({
            id: scene.id,
            startTime: scene.startTime,
            endTime: scene.endTime,
            duration: scene.duration,
            visual: scene.visualDescription,
            textOverlay: scene.textOverlay,
            voiceOver: scene.voiceOver,
            transition: scene.transition,
            cameraMovement: scene.cameraMovement
          }))
        },
        dimensions: { width: 1024, height: 1792 },
        metadata: {
          generationMode: mode,
          aiModel: storyboard.metadata.aiModel,
          imageModel: imageResponse.model,
          storyboardGenerationTime: storyboard.metadata.generationTime,
          imageGenerationTime: imageResponse.generationTimeMs,
          totalGenerationTime: storyboard.metadata.generationTime + imageResponse.generationTimeMs,
          sceneCount: storyboard.scenes.length,
          platform: 'instagram',
          videoStyle: this.getVideoStyle(brief.theme)
        }
      };

    } catch (error: any) {
      console.error('Reel generation failed, using fallback:', error);
      
      // Fallback to simple reel generation
      return this.generateFallbackReel(brief, mode);
    }
  }

  // Generate email copy
  private async generateEmailCopy(brief: ContentBrief, mode: string): Promise<AssetGenerationResult> {
    const eventDetails = brief.event_details;
    
    // Generate email content
    const textPrompt = this.buildTextPrompt(brief, 'email');
    const textResponse = await aiService.generateText({
      prompt: textPrompt,
      maxTokens: 500,
      temperature: 0.6
    });

    // Parse email structure
    const emailStructure = this.parseEmailContent(textResponse.text);

    return {
      type: AssetType.EMAIL_COPY,
      name: `${eventDetails.title} - Email`,
      contentData: {
        subject: emailStructure.subject || `Don't miss: ${eventDetails.title}`,
        body: emailStructure.body || textResponse.text,
        preheader: emailStructure.preheader || `Join us for ${eventDetails.title}`,
        layout: 'email-standard',
        sections: [
          { type: 'header', content: emailStructure.subject },
          { type: 'body', content: emailStructure.body },
          { type: 'details', content: this.formatEventDetails(eventDetails) },
          { type: 'cta', content: 'Register Now' }
        ]
      },
      metadata: {
        generationMode: mode,
        aiModel: textResponse.model,
        wordCount: textResponse.text.split(' ').length,
        estimatedReadTime: Math.ceil(textResponse.text.split(' ').length / 200),
        generationTime: textResponse.generationTimeMs
      }
    };
  }

  // Build text generation prompt based on brief and asset type
  private buildTextPrompt(brief: ContentBrief, assetType: string): string {
    const eventDetails = brief.event_details;
    const baseContext = `Event: ${eventDetails.title}
Date: ${new Date(eventDetails.date).toLocaleDateString()}
Venue: ${eventDetails.venue}
Target Audience: ${brief.target_audience}
Theme: ${brief.theme || 'General'}`;

    switch (assetType) {
      case 'poster':
        return `${baseContext}

Create an engaging subtitle or tagline for this event poster. Keep it concise, exciting, and appealing to the target audience. Focus on the benefits and experience attendees will have.`;

      case 'social_post':
        return `${baseContext}

Write an engaging social media caption for this event. Include emojis, make it shareable, and create excitement. Keep it under 150 characters for optimal engagement.`;

      case 'reel':
        return `${baseContext}

Create a 30-second video script/storyboard for this event. Format as:
Scene 1 (0-5s): [Action/Visual] - [Text Overlay]
Scene 2 (5-10s): [Action/Visual] - [Text Overlay]
Continue for 6 scenes total. Make it dynamic and engaging.`;

      case 'email':
        return `${baseContext}

Write a compelling email invitation for this event. Include:
- Engaging subject line
- Brief preheader text
- Main body with event highlights
- Clear call to action
Keep it professional but exciting.`;

      default:
        return `${baseContext}

Create engaging content for this event that would appeal to the target audience.`;
    }
  }

  // Build image generation prompt based on brief and asset type
  private buildImagePrompt(brief: ContentBrief, assetType: string): string {
    const eventDetails = brief.event_details;
    const theme = brief.theme || 'modern and vibrant';
    
    const baseStyle = `${theme} style, high quality, professional design, vibrant colors`;
    
    switch (assetType) {
      case 'poster':
        return `Event poster for "${eventDetails.title}" at ${eventDetails.venue}, ${baseStyle}, poster layout, typography space, clean composition`;
      
      case 'social_post':
        return `Social media post for "${eventDetails.title}", ${baseStyle}, square format, Instagram-ready, eye-catching`;
      
      case 'reel':
        return `Video thumbnail for "${eventDetails.title}", ${baseStyle}, vertical format, dynamic composition, engaging visual`;
      
      default:
        return `Event graphic for "${eventDetails.title}", ${baseStyle}, professional design`;
    }
  }

  // Generate relevant hashtags for social media
  private generateHashtags(brief: ContentBrief): string[] {
    const eventTitle = brief.event_details.title.toLowerCase().replace(/\s+/g, '');
    const theme = brief.theme?.toLowerCase().replace(/\s+/g, '') || 'event';
    
    return [
      `#${eventTitle}`,
      `#${theme}`,
      '#campuslife',
      '#studentevent',
      '#dontmiss',
      '#joinus'
    ];
  }

  // Get video style based on theme
  private getVideoStyle(theme?: string): 'dynamic' | 'calm' | 'energetic' | 'professional' {
    if (!theme) return 'dynamic';
    
    const lowerTheme = theme.toLowerCase();
    if (lowerTheme.includes('professional') || lowerTheme.includes('corporate')) return 'professional';
    if (lowerTheme.includes('calm') || lowerTheme.includes('peaceful')) return 'calm';
    if (lowerTheme.includes('energetic') || lowerTheme.includes('exciting')) return 'energetic';
    
    return 'dynamic';
  }

  // Generate fallback reel when storyboard service fails
  private async generateFallbackReel(brief: ContentBrief, mode: string): Promise<AssetGenerationResult> {
    const eventDetails = brief.event_details;
    
    // Generate simple text content
    const textPrompt = this.buildTextPrompt(brief, 'reel');
    const textResponse = await aiService.generateText({
      prompt: textPrompt,
      maxTokens: 200,
      temperature: 0.7
    });

    // Generate thumbnail image
    const imagePrompt = this.buildImagePrompt(brief, 'reel');
    const imageResponse = await aiService.generateImage({
      prompt: imagePrompt,
      size: '1024x1792',
      quality: mode === 'cloud-quality' ? 'hd' : 'standard'
    });

    // Create simple fallback scenes
    const fallbackScenes = [
      {
        id: 1,
        startTime: 0,
        endTime: 10,
        duration: 10,
        visual: `Opening shot of ${eventDetails.title}`,
        textOverlay: eventDetails.title,
        transition: 'fade-in'
      },
      {
        id: 2,
        startTime: 10,
        endTime: 20,
        duration: 10,
        visual: 'Event highlights and key information',
        textOverlay: `${new Date(eventDetails.date).toLocaleDateString()} at ${eventDetails.venue}`,
        transition: 'cut'
      },
      {
        id: 3,
        startTime: 20,
        endTime: 30,
        duration: 10,
        visual: 'Call to action and closing',
        textOverlay: 'Join Us!',
        transition: 'fade-out'
      }
    ];

    return {
      type: AssetType.REEL,
      name: `${eventDetails.title} - Reel`,
      contentData: {
        script: textResponse.text,
        thumbnailUrl: imageResponse.imageUrl,
        storyboard: fallbackScenes,
        duration: 30,
        layout: 'reel-vertical',
        scenes: fallbackScenes
      },
      dimensions: { width: 1024, height: 1792 },
      metadata: {
        generationMode: mode,
        aiModel: textResponse.model,
        imageModel: imageResponse.model,
        fallbackUsed: true,
        generationTime: textResponse.generationTimeMs + imageResponse.generationTimeMs
      }
    };
  }

  // Parse email content structure
  private parseEmailContent(text: string): {
    subject?: string;
    preheader?: string;
    body: string;
  } {
    const lines = text.split('\n').filter(line => line.trim());
    
    let subject = '';
    let preheader = '';
    let body = text;

    // Try to extract subject line
    const subjectMatch = text.match(/subject:?\s*(.+)/i);
    if (subjectMatch) {
      subject = subjectMatch[1].trim();
    }

    // Try to extract preheader
    const preheaderMatch = text.match(/preheader:?\s*(.+)/i);
    if (preheaderMatch) {
      preheader = preheaderMatch[1].trim();
    }

    return { subject, preheader, body };
  }

  // Format event details for email
  private formatEventDetails(eventDetails: any): string {
    return `
📅 Date: ${new Date(eventDetails.date).toLocaleDateString()}
📍 Venue: ${eventDetails.venue}
${eventDetails.duration ? `⏰ Duration: ${eventDetails.duration}` : ''}
${eventDetails.capacity ? `👥 Capacity: ${eventDetails.capacity} people` : ''}
    `.trim();
  }

  // Notify progress to registered callbacks
  private notifyProgress(
    briefId: string, 
    packId: string, 
    completed: number, 
    total: number, 
    currentAsset?: string, 
    error?: string
  ): void {
    const callback = this.progressCallbacks.get(briefId);
    if (callback) {
      callback({
        briefId,
        packId,
        completedAssets: completed,
        totalAssets: total,
        currentAsset,
        error
      });
    }
  }
}

// Export singleton instance
export const contentGenerationService = new ContentGenerationService();