import { aiService } from './aiService';
import { ContentBrief } from '../models/ContentBrief';

// Storyboard scene interface
export interface StoryboardScene {
  id: number;
  startTime: number;
  endTime: number;
  duration: number;
  visualDescription: string;
  textOverlay?: string;
  voiceOver?: string;
  transition?: string;
  cameraMovement?: string;
  musicCue?: string;
}

// Storyboard generation request
export interface StoryboardRequest {
  brief: ContentBrief;
  duration: number; // Total video duration in seconds
  style: 'dynamic' | 'calm' | 'energetic' | 'professional';
  platform: 'instagram' | 'tiktok' | 'youtube' | 'general';
}

// Storyboard generation response
export interface StoryboardResponse {
  scenes: StoryboardScene[];
  totalDuration: number;
  metadata: {
    generatedAt: Date;
    aiModel: string;
    generationTime: number;
    sceneCount: number;
  };
}

// Storyboard Service for video content generation
export class StoryboardService {
  
  // Generate complete storyboard for video content
  public async generateStoryboard(request: StoryboardRequest): Promise<StoryboardResponse> {
    const startTime = Date.now();
    
    try {
      // Build comprehensive prompt for storyboard generation
      const prompt = this.buildStoryboardPrompt(request);
      
      // Generate storyboard content using AI
      const aiResponse = await aiService.generateText({
        prompt,
        maxTokens: 800,
        temperature: 0.7,
        systemPrompt: this.getSystemPrompt(request.platform)
      });

      // Parse the AI response into structured scenes
      const scenes = this.parseStoryboardText(aiResponse.text, request.duration);
      
      // Validate and adjust scene timings
      const validatedScenes = this.validateSceneTiming(scenes, request.duration);

      const generationTime = Date.now() - startTime;

      return {
        scenes: validatedScenes,
        totalDuration: request.duration,
        metadata: {
          generatedAt: new Date(),
          aiModel: aiResponse.model,
          generationTime,
          sceneCount: validatedScenes.length
        }
      };

    } catch (error: any) {
      console.error('Storyboard generation failed:', error);
      
      // Return fallback storyboard
      return this.generateFallbackStoryboard(request, Date.now() - startTime);
    }
  }

  // Build AI prompt for storyboard generation
  private buildStoryboardPrompt(request: StoryboardRequest): string {
    const { brief, duration, style, platform } = request;
    const eventDetails = brief.event_details;

    const platformSpecs = this.getPlatformSpecifications(platform);
    
    return `Create a ${duration}-second video storyboard for "${eventDetails.title}" event.

Event Details:
- Title: ${eventDetails.title}
- Date: ${new Date(eventDetails.date).toLocaleDateString()}
- Venue: ${eventDetails.venue}
- Target Audience: ${brief.target_audience}
- Theme: ${brief.theme || 'engaging and modern'}

Video Specifications:
- Duration: ${duration} seconds
- Style: ${style}
- Platform: ${platform}
- ${platformSpecs}

Format each scene as:
Scene X (start-end seconds): [Visual Description] | Text: [Overlay Text] | Voice: [Voiceover] | Transition: [Transition Type]

Create ${Math.ceil(duration / 5)} engaging scenes that tell a compelling story about the event. Include:
- Hook in first 3 seconds
- Event highlights and benefits
- Clear call to action
- Smooth transitions between scenes
- Platform-appropriate pacing

Make it ${style} and optimized for ${platform}.`;
  }

  // Get system prompt based on platform
  private getSystemPrompt(platform: string): string {
    const prompts = {
      instagram: "You are a social media content creator specializing in Instagram Reels. Create engaging, trendy storyboards that capture attention quickly and encourage sharing.",
      tiktok: "You are a TikTok content creator. Focus on fast-paced, entertaining content with strong hooks and viral potential. Use trending formats and quick cuts.",
      youtube: "You are a YouTube content creator. Create well-structured storyboards with clear storytelling, good pacing, and strong viewer retention elements.",
      general: "You are a video content creator. Create professional, engaging storyboards suitable for multiple platforms with clear messaging and good visual flow."
    };

    return prompts[platform as keyof typeof prompts] || prompts.general;
  }

  // Get platform-specific specifications
  private getPlatformSpecifications(platform: string): string {
    const specs = {
      instagram: "Vertical 9:16 format, fast-paced cuts, trending music, hashtag-friendly content",
      tiktok: "Vertical format, hook within 3 seconds, trending sounds, quick transitions",
      youtube: "Horizontal or vertical, longer attention span, detailed storytelling allowed",
      general: "Flexible format, clear messaging, professional presentation"
    };

    return specs[platform as keyof typeof specs] || specs.general;
  }

  // Parse AI-generated text into structured scenes
  private parseStoryboardText(text: string, totalDuration: number): StoryboardScene[] {
    const scenes: StoryboardScene[] = [];
    const sceneRegex = /Scene\s+(\d+)\s*\((\d+)-(\d+)\s*seconds?\):\s*(.+?)(?=Scene\s+\d+|$)/gi;
    
    let match;
    let sceneId = 1;

    while ((match = sceneRegex.exec(text)) !== null) {
      const [, , startStr, endStr, content] = match;
      const startTime = parseInt(startStr) || ((sceneId - 1) * Math.floor(totalDuration / 6));
      const endTime = parseInt(endStr) || (sceneId * Math.floor(totalDuration / 6));
      
      const scene = this.parseSceneContent(content, sceneId, startTime, endTime);
      scenes.push(scene);
      sceneId++;
    }

    // If no scenes were parsed, create fallback scenes
    if (scenes.length === 0) {
      return this.createFallbackScenes(totalDuration);
    }

    return scenes;
  }

  // Parse individual scene content
  private parseSceneContent(content: string, id: number, startTime: number, endTime: number): StoryboardScene {
    const duration = endTime - startTime;
    
    // Extract different components using regex
    const textMatch = content.match(/Text:\s*([^|]+)/i);
    const voiceMatch = content.match(/Voice:\s*([^|]+)/i);
    const transitionMatch = content.match(/Transition:\s*([^|]+)/i);
    
    // The visual description is everything before the first |
    const visualDescription = content.split('|')[0].trim();

    return {
      id,
      startTime,
      endTime,
      duration,
      visualDescription: visualDescription || `Scene ${id} visual`,
      textOverlay: textMatch?.[1]?.trim(),
      voiceOver: voiceMatch?.[1]?.trim(),
      transition: transitionMatch?.[1]?.trim() || 'fade',
      cameraMovement: this.suggestCameraMovement(visualDescription),
      musicCue: this.suggestMusicCue(id, duration)
    };
  }

  // Validate and adjust scene timing to fit total duration
  private validateSceneTiming(scenes: StoryboardScene[], totalDuration: number): StoryboardScene[] {
    if (scenes.length === 0) {
      return this.createFallbackScenes(totalDuration);
    }

    const sceneDuration = totalDuration / scenes.length;
    
    return scenes.map((scene, index) => ({
      ...scene,
      id: index + 1,
      startTime: index * sceneDuration,
      endTime: (index + 1) * sceneDuration,
      duration: sceneDuration
    }));
  }

  // Create fallback scenes when parsing fails
  private createFallbackScenes(totalDuration: number): StoryboardScene[] {
    const sceneCount = Math.max(3, Math.min(6, Math.ceil(totalDuration / 5)));
    const sceneDuration = totalDuration / sceneCount;
    
    const fallbackScenes = [
      "Opening hook - Show event excitement and energy",
      "Event highlights - Display key features and benefits", 
      "Community aspect - Show people enjoying and connecting",
      "Event details - Display date, time, and location clearly",
      "Call to action - Encourage registration or attendance",
      "Closing - Reinforce event branding and excitement"
    ];

    return Array.from({ length: sceneCount }, (_, index) => ({
      id: index + 1,
      startTime: index * sceneDuration,
      endTime: (index + 1) * sceneDuration,
      duration: sceneDuration,
      visualDescription: fallbackScenes[index] || `Scene ${index + 1} content`,
      textOverlay: index === 0 ? "Don't Miss Out!" : 
                   index === sceneCount - 1 ? "Register Now!" : undefined,
      voiceOver: index === 0 ? "Join us for an amazing event!" : undefined,
      transition: index === 0 ? 'fade-in' : index === sceneCount - 1 ? 'fade-out' : 'cut',
      cameraMovement: 'static',
      musicCue: index === 0 ? 'upbeat-intro' : 'background'
    }));
  }

  // Suggest camera movement based on visual description
  private suggestCameraMovement(visualDescription: string): string {
    const description = visualDescription.toLowerCase();
    
    if (description.includes('zoom') || description.includes('close')) return 'zoom-in';
    if (description.includes('wide') || description.includes('overview')) return 'zoom-out';
    if (description.includes('pan') || description.includes('across')) return 'pan';
    if (description.includes('dynamic') || description.includes('movement')) return 'tracking';
    
    return 'static';
  }

  // Suggest music cue based on scene position and duration
  private suggestMusicCue(sceneId: number, duration: number): string {
    if (sceneId === 1) return 'intro-build';
    if (duration > 8) return 'main-theme';
    if (sceneId <= 2) return 'upbeat-energy';
    
    return 'background-ambient';
  }

  // Generate fallback storyboard when AI generation fails
  private generateFallbackStoryboard(request: StoryboardRequest, generationTime: number): StoryboardResponse {
    const scenes = this.createFallbackScenes(request.duration);
    
    return {
      scenes,
      totalDuration: request.duration,
      metadata: {
        generatedAt: new Date(),
        aiModel: 'fallback-storyboard-v1',
        generationTime,
        sceneCount: scenes.length
      }
    };
  }

  // Export storyboard to different formats
  public exportStoryboard(storyboard: StoryboardResponse, format: 'json' | 'csv' | 'script'): string {
    switch (format) {
      case 'json':
        return JSON.stringify(storyboard, null, 2);
      
      case 'csv':
        return this.exportToCsv(storyboard);
      
      case 'script':
        return this.exportToScript(storyboard);
      
      default:
        return JSON.stringify(storyboard, null, 2);
    }
  }

  // Export storyboard to CSV format
  private exportToCsv(storyboard: StoryboardResponse): string {
    const headers = ['Scene', 'Start Time', 'End Time', 'Duration', 'Visual Description', 'Text Overlay', 'Voice Over', 'Transition'];
    const rows = storyboard.scenes.map(scene => [
      scene.id,
      scene.startTime,
      scene.endTime,
      scene.duration,
      `"${scene.visualDescription}"`,
      `"${scene.textOverlay || ''}"`,
      `"${scene.voiceOver || ''}"`,
      scene.transition || ''
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  // Export storyboard to script format
  private exportToScript(storyboard: StoryboardResponse): string {
    return storyboard.scenes.map(scene => {
      let script = `SCENE ${scene.id} (${scene.startTime}s - ${scene.endTime}s)\n`;
      script += `VISUAL: ${scene.visualDescription}\n`;
      
      if (scene.textOverlay) {
        script += `TEXT OVERLAY: ${scene.textOverlay}\n`;
      }
      
      if (scene.voiceOver) {
        script += `VOICE OVER: ${scene.voiceOver}\n`;
      }
      
      if (scene.transition) {
        script += `TRANSITION: ${scene.transition}\n`;
      }
      
      return script + '\n';
    }).join('---\n\n');
  }
}

// Export singleton instance
export const storyboardService = new StoryboardService();