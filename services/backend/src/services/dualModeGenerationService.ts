import { aiService } from './aiService';
import { contentGenerationService } from './contentGenerationService';
import { ContentBrief, AssetType } from '../models/ContentBrief';
import { CreativePack } from '../models/CreativePack';

// Generation mode configuration
export interface GenerationModeConfig {
  mode: 'lightweight' | 'cloud-quality';
  textModel?: string;
  imageModel?: string;
  maxTokens?: number;
  imageQuality?: 'standard' | 'hd';
  timeout?: number;
  enableFallback?: boolean;
}

// Lightweight generation templates
interface LightweightTemplate {
  type: AssetType;
  template: string;
  placeholders: string[];
}

// Dual-mode generation request
export interface DualModeRequest {
  briefId: string;
  primaryMode: 'lightweight' | 'cloud-quality';
  fallbackMode?: 'lightweight' | 'cloud-quality';
  enableProgressiveGeneration?: boolean;
  priority?: 'low' | 'normal' | 'high';
}

// Generation result with mode information
export interface DualModeResult {
  packId: string;
  mode: 'lightweight' | 'cloud-quality';
  generationTime: number;
  assetsGenerated: number;
  fallbackUsed: boolean;
  qualityScore: number;
  canUpgrade: boolean;
}

// Dual Mode Generation Service
export class DualModeGenerationService {
  private lightweightTemplates: Map<AssetType, LightweightTemplate[]> = new Map();
  private modeConfigs: Map<string, GenerationModeConfig> = new Map();

  constructor() {
    this.initializeLightweightTemplates();
    this.initializeModeConfigs();
  }

  // Initialize lightweight templates for fast generation
  private initializeLightweightTemplates(): void {
    // Poster templates
    this.lightweightTemplates.set(AssetType.POSTER, [
      {
        type: AssetType.POSTER,
        template: "Join us for {EVENT_TITLE}!\n\n📅 {EVENT_DATE}\n📍 {EVENT_VENUE}\n\n{TARGET_AUDIENCE} - Don't miss this amazing opportunity!",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      },
      {
        type: AssetType.POSTER,
        template: "{EVENT_TITLE}\n\nAn exciting event for {TARGET_AUDIENCE}\n\nWhen: {EVENT_DATE}\nWhere: {EVENT_VENUE}\n\nSee you there!",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      }
    ]);

    // Social post templates
    this.lightweightTemplates.set(AssetType.SOCIAL_POST, [
      {
        type: AssetType.SOCIAL_POST,
        template: "🎉 {EVENT_TITLE} is coming! Join us on {EVENT_DATE} at {EVENT_VENUE}. Perfect for {TARGET_AUDIENCE}! #DontMiss #JoinUs",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      },
      {
        type: AssetType.SOCIAL_POST,
        template: "Mark your calendars! 📅 {EVENT_TITLE} - {EVENT_DATE} at {EVENT_VENUE}. Calling all {TARGET_AUDIENCE}! 🚀",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      }
    ]);

    // Email templates
    this.lightweightTemplates.set(AssetType.EMAIL_COPY, [
      {
        type: AssetType.EMAIL_COPY,
        template: "Subject: Don't miss {EVENT_TITLE}!\n\nDear {TARGET_AUDIENCE},\n\nWe're excited to invite you to {EVENT_TITLE}!\n\nEvent Details:\n📅 Date: {EVENT_DATE}\n📍 Venue: {EVENT_VENUE}\n\nThis event is perfect for {TARGET_AUDIENCE} and promises to be an unforgettable experience.\n\nRegister now to secure your spot!\n\nBest regards,\nThe Event Team",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      }
    ]);

    // Reel templates (simplified storyboard)
    this.lightweightTemplates.set(AssetType.REEL, [
      {
        type: AssetType.REEL,
        template: "Scene 1 (0-10s): Opening with {EVENT_TITLE} title\nScene 2 (10-20s): Show {EVENT_DATE} and {EVENT_VENUE}\nScene 3 (20-30s): Call to action for {TARGET_AUDIENCE}",
        placeholders: ['EVENT_TITLE', 'EVENT_DATE', 'EVENT_VENUE', 'TARGET_AUDIENCE']
      }
    ]);
  }

  // Initialize mode configurations
  private initializeModeConfigs(): void {
    this.modeConfigs.set('lightweight', {
      mode: 'lightweight',
      textModel: 'gpt-3.5-turbo',
      imageModel: 'dall-e-2',
      maxTokens: 150,
      imageQuality: 'standard',
      timeout: 10000, // 10 seconds
      enableFallback: true
    });

    this.modeConfigs.set('cloud-quality', {
      mode: 'cloud-quality',
      textModel: 'gpt-4o-mini',
      imageModel: 'dall-e-3',
      maxTokens: 500,
      imageQuality: 'hd',
      timeout: 60000, // 60 seconds
      enableFallback: true
    });
  }

  // Generate content using dual-mode approach
  public async generateWithDualMode(request: DualModeRequest): Promise<DualModeResult> {
    const startTime = Date.now();
    let mode = request.primaryMode;
    let fallbackUsed = false;

    try {
      // Try primary mode first
      const result = await this.generateWithMode(request.briefId, mode);
      
      return {
        packId: result.id,
        mode,
        generationTime: Date.now() - startTime,
        assetsGenerated: result.total_assets,
        fallbackUsed,
        qualityScore: this.calculateQualityScore(mode, result),
        canUpgrade: mode === 'lightweight'
      };

    } catch (error: any) {
      console.error(`${mode} generation failed:`, error);

      // Try fallback mode if specified
      if (request.fallbackMode && request.fallbackMode !== mode) {
        try {
          mode = request.fallbackMode;
          fallbackUsed = true;
          
          const result = await this.generateWithMode(request.briefId, mode);
          
          return {
            packId: result.id,
            mode,
            generationTime: Date.now() - startTime,
            assetsGenerated: result.total_assets,
            fallbackUsed,
            qualityScore: this.calculateQualityScore(mode, result),
            canUpgrade: mode === 'lightweight'
          };

        } catch (fallbackError: any) {
          console.error(`Fallback ${mode} generation also failed:`, fallbackError);
        }
      }

      // If all else fails, use lightweight template generation
      return await this.generateWithTemplates(request.briefId, startTime);
    }
  }

  // Generate content with specific mode
  private async generateWithMode(briefId: string, mode: 'lightweight' | 'cloud-quality') {
    const config = this.modeConfigs.get(mode);
    if (!config) {
      throw new Error(`Unknown generation mode: ${mode}`);
    }

    // Configure AI service for this mode
    const originalConfig = await aiService.getServiceStatus();
    
    // Generate using content generation service with mode-specific settings
    return await contentGenerationService.generateCreativePack({
      briefId,
      mode,
      priority: 'normal'
    });
  }

  // Generate content using lightweight templates as last resort
  private async generateWithTemplates(briefId: string, startTime: number): Promise<DualModeResult> {
    const brief = await ContentBrief.findByPk(briefId);
    if (!brief) {
      throw new Error(`Content brief not found: ${briefId}`);
    }

    // Use template-based generation for each asset type
    const templateResults = await Promise.all(
      brief.output_types.map(assetType => this.generateFromTemplate(brief, assetType))
    );

    // Create a mock pack result
    const mockPackId = `template-pack-${Date.now()}`;
    
    return {
      packId: mockPackId,
      mode: 'lightweight',
      generationTime: Date.now() - startTime,
      assetsGenerated: templateResults.length,
      fallbackUsed: true,
      qualityScore: 0.6, // Template-based generation gets lower quality score
      canUpgrade: true
    };
  }

  // Generate asset from template
  private async generateFromTemplate(brief: ContentBrief, assetType: AssetType): Promise<any> {
    const templates = this.lightweightTemplates.get(assetType);
    if (!templates || templates.length === 0) {
      throw new Error(`No templates available for asset type: ${assetType}`);
    }

    // Select random template
    const template = templates[Math.floor(Math.random() * templates.length)];
    
    // Fill template placeholders
    let content = template.template;
    const eventDetails = brief.event_details;
    
    const replacements = {
      'EVENT_TITLE': eventDetails.title,
      'EVENT_DATE': new Date(eventDetails.date).toLocaleDateString(),
      'EVENT_VENUE': eventDetails.venue,
      'TARGET_AUDIENCE': brief.target_audience,
      'EVENT_THEME': brief.theme || 'exciting'
    };

    for (const [placeholder, value] of Object.entries(replacements)) {
      content = content.replace(new RegExp(`{${placeholder}}`, 'g'), value);
    }

    return {
      type: assetType,
      content,
      generatedAt: new Date(),
      method: 'template'
    };
  }

  // Calculate quality score based on mode and result
  private calculateQualityScore(mode: string, result: any): number {
    let baseScore = mode === 'cloud-quality' ? 0.9 : 0.7;
    
    // Adjust based on completion
    if (result.completed_assets < result.total_assets) {
      baseScore *= (result.completed_assets / result.total_assets);
    }

    // Adjust based on generation metadata
    if (result.generation_metadata?.error_details) {
      baseScore *= 0.8;
    }

    return Math.round(baseScore * 100) / 100;
  }

  // Upgrade existing pack from lightweight to cloud-quality
  public async upgradeToCloudQuality(packId: string): Promise<DualModeResult> {
    const startTime = Date.now();
    
    try {
      // Find the existing pack
      const pack = await CreativePack.findByPk(packId);
      if (!pack) {
        throw new Error(`Creative pack not found: ${packId}`);
      }

      // Get the original brief
      const brief = await ContentBrief.findByPk(pack.brief_id);
      if (!brief) {
        throw new Error(`Content brief not found for pack: ${packId}`);
      }

      // Generate new cloud-quality version
      const upgradedPack = await this.generateWithMode(brief.id, 'cloud-quality');

      return {
        packId: upgradedPack.id,
        mode: 'cloud-quality',
        generationTime: Date.now() - startTime,
        assetsGenerated: upgradedPack.total_assets,
        fallbackUsed: false,
        qualityScore: this.calculateQualityScore('cloud-quality', upgradedPack),
        canUpgrade: false
      };

    } catch (error: any) {
      console.error('Pack upgrade failed:', error);
      throw new Error(`Failed to upgrade pack to cloud quality: ${error.message}`);
    }
  }

  // Get generation mode recommendations based on context
  public getRecommendedMode(context: {
    userTier?: 'free' | 'premium' | 'enterprise';
    urgency?: 'low' | 'normal' | 'high';
    networkSpeed?: 'slow' | 'normal' | 'fast';
    deviceType?: 'mobile' | 'desktop';
  }): 'lightweight' | 'cloud-quality' {
    // Free tier users get lightweight by default
    if (context.userTier === 'free') {
      return 'lightweight';
    }

    // High urgency suggests lightweight for speed
    if (context.urgency === 'high') {
      return 'lightweight';
    }

    // Slow network suggests lightweight
    if (context.networkSpeed === 'slow') {
      return 'lightweight';
    }

    // Mobile devices might prefer lightweight
    if (context.deviceType === 'mobile' && context.networkSpeed !== 'fast') {
      return 'lightweight';
    }

    // Default to cloud-quality for premium users with good conditions
    return 'cloud-quality';
  }

  // Get mode comparison information
  public getModeComparison(): {
    lightweight: {
      speed: string;
      quality: string;
      cost: string;
      features: string[];
    };
    cloudQuality: {
      speed: string;
      quality: string;
      cost: string;
      features: string[];
    };
  } {
    return {
      lightweight: {
        speed: 'Fast (5-15 seconds)',
        quality: 'Good (Template-based with AI enhancement)',
        cost: 'Low',
        features: [
          'Quick generation',
          'Template-based content',
          'Basic AI enhancement',
          'Standard image quality',
          'Mobile-optimized'
        ]
      },
      cloudQuality: {
        speed: 'Slower (30-90 seconds)',
        quality: 'Excellent (Full AI generation)',
        cost: 'Higher',
        features: [
          'Custom AI-generated content',
          'High-quality images',
          'Advanced storyboards',
          'Detailed customization',
          'Professional output'
        ]
      }
    };
  }
}

// Export singleton instance
export const dualModeGenerationService = new DualModeGenerationService();