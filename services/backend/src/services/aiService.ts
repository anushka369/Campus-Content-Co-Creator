import OpenAI from 'openai';
import * as dotenv from 'dotenv';

dotenv.config();

// AI Service configuration
export interface AIServiceConfig {
  openaiApiKey?: string;
  textModel: string;
  imageModel: string;
  maxRetries: number;
  timeoutMs: number;
  fallbackEnabled: boolean;
}

// Text generation request interface
export interface TextGenerationRequest {
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}

// Text generation response interface
export interface TextGenerationResponse {
  text: string;
  model: string;
  tokensUsed: number;
  generationTimeMs: number;
}

// Image generation request interface
export interface ImageGenerationRequest {
  prompt: string;
  size?: '1024x1024' | '1792x1024' | '1024x1792';
  quality?: 'standard' | 'hd';
  style?: 'vivid' | 'natural';
}

// Image generation response interface
export interface ImageGenerationResponse {
  imageUrl: string;
  revisedPrompt?: string;
  model: string;
  generationTimeMs: number;
}

// AI Service error types
export class AIServiceError extends Error {
  constructor(
    message: string,
    public code: string,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'AIServiceError';
  }
}

// Main AI Service class
export class AIService {
  private openai: OpenAI | null = null;
  private config: AIServiceConfig;

  constructor(config?: Partial<AIServiceConfig>) {
    this.config = {
      openaiApiKey: process.env.OPENAI_API_KEY,
      textModel: 'gpt-4o-mini',
      imageModel: 'dall-e-3',
      maxRetries: 3,
      timeoutMs: 30000,
      fallbackEnabled: true,
      ...config
    };

    this.initializeOpenAI();
  }

  private initializeOpenAI(): void {
    if (this.config.openaiApiKey) {
      this.openai = new OpenAI({
        apiKey: this.config.openaiApiKey,
        timeout: this.config.timeoutMs,
      });
    } else {
      console.warn('OpenAI API key not provided. AI service will use fallback responses.');
    }
  }

  // Check if AI service is available
  public isAvailable(): boolean {
    return this.openai !== null;
  }

  // Generate text content using OpenAI
  public async generateText(request: TextGenerationRequest): Promise<TextGenerationResponse> {
    const startTime = Date.now();

    if (!this.isAvailable()) {
      if (this.config.fallbackEnabled) {
        return this.generateFallbackText(request, startTime);
      }
      throw new AIServiceError('AI service not available', 'SERVICE_UNAVAILABLE');
    }

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
      
      if (request.systemPrompt) {
        messages.push({
          role: 'system',
          content: request.systemPrompt
        });
      }

      messages.push({
        role: 'user',
        content: request.prompt
      });

      const completion = await this.openai!.chat.completions.create({
        model: this.config.textModel,
        messages,
        max_tokens: request.maxTokens || 1000,
        temperature: request.temperature || 0.7,
      });

      const generationTimeMs = Date.now() - startTime;
      const text = completion.choices[0]?.message?.content || '';
      const tokensUsed = completion.usage?.total_tokens || 0;

      return {
        text,
        model: this.config.textModel,
        tokensUsed,
        generationTimeMs
      };

    } catch (error: any) {
      console.error('OpenAI text generation error:', error);
      
      if (this.config.fallbackEnabled) {
        return this.generateFallbackText(request, startTime);
      }

      throw new AIServiceError(
        `Text generation failed: ${error.message}`,
        'GENERATION_FAILED',
        this.isRetryableError(error)
      );
    }
  }

  // Generate images using OpenAI DALL-E
  public async generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResponse> {
    const startTime = Date.now();

    if (!this.isAvailable()) {
      if (this.config.fallbackEnabled) {
        return this.generateFallbackImage(request, startTime);
      }
      throw new AIServiceError('AI service not available', 'SERVICE_UNAVAILABLE');
    }

    try {
      const response = await this.openai!.images.generate({
        model: this.config.imageModel,
        prompt: request.prompt,
        size: request.size || '1024x1024',
        quality: request.quality || 'standard',
        style: request.style || 'vivid',
        n: 1,
      });

      const generationTimeMs = Date.now() - startTime;
      const imageData = response.data?.[0];

      if (!imageData?.url) {
        throw new Error('No image URL returned from OpenAI');
      }

      return {
        imageUrl: imageData.url,
        revisedPrompt: imageData.revised_prompt,
        model: this.config.imageModel,
        generationTimeMs
      };

    } catch (error: any) {
      console.error('OpenAI image generation error:', error);
      
      if (this.config.fallbackEnabled) {
        return this.generateFallbackImage(request, startTime);
      }

      throw new AIServiceError(
        `Image generation failed: ${error.message}`,
        'GENERATION_FAILED',
        this.isRetryableError(error)
      );
    }
  }

  // Retry mechanism with exponential backoff
  public async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = this.config.maxRetries
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        lastError = error;

        if (attempt === maxRetries || !this.isRetryableError(error)) {
          throw error;
        }

        // Exponential backoff: 1s, 2s, 4s, 8s...
        const delayMs = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    throw lastError!;
  }

  // Check if error is retryable
  private isRetryableError(error: any): boolean {
    if (error instanceof AIServiceError) {
      return error.retryable;
    }

    // OpenAI specific error handling
    if (error.status) {
      // Retry on rate limits, server errors, timeouts
      return [429, 500, 502, 503, 504].includes(error.status);
    }

    // Retry on network errors
    return error.code === 'ECONNRESET' || 
           error.code === 'ETIMEDOUT' || 
           error.message.includes('timeout');
  }

  // Fallback text generation for demo purposes
  private generateFallbackText(request: TextGenerationRequest, startTime: number): TextGenerationResponse {
    const templates = [
      "Join us for an exciting event! This will be an amazing opportunity to connect with fellow students and experience something truly special.",
      "Don't miss out on this incredible event! We've planned an unforgettable experience that you won't want to miss.",
      "Mark your calendars! This event promises to be engaging, fun, and full of great memories.",
      "We're thrilled to invite you to this special event. Come join us for an experience you'll remember!"
    ];

    const randomTemplate = templates[Math.floor(Math.random() * templates.length)];
    const generationTimeMs = Date.now() - startTime;

    return {
      text: randomTemplate,
      model: 'fallback-text-v1',
      tokensUsed: randomTemplate.split(' ').length,
      generationTimeMs
    };
  }

  // Fallback image generation for demo purposes
  private generateFallbackImage(request: ImageGenerationRequest, startTime: number): ImageGenerationResponse {
    // Return a placeholder image service URL
    const size = request.size || '1024x1024';
    const [width, height] = size.split('x').map(Number);
    const placeholderUrl = `https://via.placeholder.com/${width}x${height}/4F46E5/FFFFFF?text=Event+Poster`;
    
    const generationTimeMs = Date.now() - startTime;

    return {
      imageUrl: placeholderUrl,
      revisedPrompt: `Fallback placeholder image for: ${request.prompt}`,
      model: 'fallback-image-v1',
      generationTimeMs
    };
  }

  // Get service status and health
  public async getServiceStatus(): Promise<{
    available: boolean;
    models: {
      text: string;
      image: string;
    };
    fallbackEnabled: boolean;
    lastHealthCheck: Date;
  }> {
    return {
      available: this.isAvailable(),
      models: {
        text: this.config.textModel,
        image: this.config.imageModel
      },
      fallbackEnabled: this.config.fallbackEnabled,
      lastHealthCheck: new Date()
    };
  }
}

// Export singleton instance
export const aiService = new AIService();