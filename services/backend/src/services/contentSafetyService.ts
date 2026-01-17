import OpenAI from 'openai';
import sanitizeHtml from 'sanitize-html';

// Content safety configuration
export interface SafetyConfig {
  enableNSFWDetection: boolean;
  enableBiasDetection: boolean;
  enableAccessibilityCheck: boolean;
  nsfwThreshold: number;
  biasThreshold: number;
  accessibilityStandard: 'WCAG_AA' | 'WCAG_AAA';
  enableTextModeration: boolean;
  enableImageModeration: boolean;
}

// NSFW detection result
export interface NSFWDetectionResult {
  isNSFW: boolean;
  confidence: number;
  categories: {
    sexual: number;
    violence: number;
    harassment: number;
    selfHarm: number;
    hateful: number;
  };
  flaggedContent: string[];
}

// Bias detection result
export interface BiasDetectionResult {
  hasBias: boolean;
  confidence: number;
  biasTypes: {
    gender: number;
    racial: number;
    religious: number;
    political: number;
    ageism: number;
    ableism: number;
  };
  flaggedPhrases: Array<{
    phrase: string;
    type: string;
    severity: 'low' | 'medium' | 'high';
    suggestion?: string;
  }>;
}

// Accessibility check result
export interface AccessibilityResult {
  isCompliant: boolean;
  score: number;
  issues: Array<{
    type: 'contrast' | 'alt_text' | 'font_size' | 'color_only' | 'structure';
    severity: 'error' | 'warning' | 'info';
    description: string;
    element?: string;
    suggestion: string;
  }>;
  wcagLevel: 'A' | 'AA' | 'AAA' | 'FAIL';
}

// Overall content safety result
export interface ContentSafetyResult {
  isSafe: boolean;
  overallScore: number;
  nsfw: NSFWDetectionResult;
  bias: BiasDetectionResult;
  accessibility: AccessibilityResult;
  metadata: {
    analysisTime: number;
    contentLength: number;
    checksPerformed: string[];
  };
}

// Content input for safety analysis
export interface ContentInput {
  text?: string;
  imageUrl?: string;
  htmlContent?: string;
  metadata?: {
    type: 'poster' | 'social_post' | 'email' | 'reel';
    platform?: string;
    targetAudience?: string;
  };
}

// Content Safety Service
export class ContentSafetyService {
  private config: SafetyConfig;
  private openai: OpenAI | null = null;

  // Bias detection patterns
  private biasPatterns = {
    gender: [
      /\b(guys?|dudes?|bros?)\b/gi, // Male-centric language
      /\b(girls?|chicks?|ladies)\b/gi, // Potentially diminutive
      /\b(mankind|manpower|man-made)\b/gi, // Male-default language
    ],
    racial: [
      /\b(exotic|urban|articulate)\b/gi, // Coded language
      /\b(colored|oriental)\b/gi, // Outdated terms
    ],
    religious: [
      /\b(crusade|jihad)\b/gi, // Religious warfare terms
    ],
    ageism: [
      /\b(young blood|old-timer|senior moment)\b/gi,
    ],
    ableism: [
      /\b(crazy|insane|lame|blind to|deaf to)\b/gi, // Ableist metaphors
    ]
  };

  // NSFW keywords and patterns
  private nsfwPatterns = [
    /\b(explicit|adult|mature|nsfw)\b/gi,
    /\b(violence|violent|aggressive|attack)\b/gi,
    /\b(hate|hatred|discriminat)\b/gi,
  ];

  constructor(config?: Partial<SafetyConfig>) {
    this.config = {
      enableNSFWDetection: true,
      enableBiasDetection: true,
      enableAccessibilityCheck: true,
      nsfwThreshold: 0.7,
      biasThreshold: 0.6,
      accessibilityStandard: 'WCAG_AA',
      enableTextModeration: true,
      enableImageModeration: true,
      ...config
    };

    this.initializeServices();
  }

  // Initialize OpenAI for content moderation
  private initializeServices(): void {
    if (process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    } else {
      console.warn('OpenAI API key not found. Content safety will use rule-based detection only.');
    }
  }

  // Analyze content for safety issues
  public async analyzeContent(content: ContentInput): Promise<ContentSafetyResult> {
    const startTime = Date.now();
    const checksPerformed: string[] = [];

    try {
      // Initialize results
      let nsfwResult: NSFWDetectionResult = {
        isNSFW: false,
        confidence: 0,
        categories: { sexual: 0, violence: 0, harassment: 0, selfHarm: 0, hateful: 0 },
        flaggedContent: []
      };

      let biasResult: BiasDetectionResult = {
        hasBias: false,
        confidence: 0,
        biasTypes: { gender: 0, racial: 0, religious: 0, political: 0, ageism: 0, ableism: 0 },
        flaggedPhrases: []
      };

      let accessibilityResult: AccessibilityResult = {
        isCompliant: true,
        score: 100,
        issues: [],
        wcagLevel: 'AA'
      };

      // Perform NSFW detection
      if (this.config.enableNSFWDetection) {
        checksPerformed.push('NSFW Detection');
        nsfwResult = await this.detectNSFW(content);
      }

      // Perform bias detection
      if (this.config.enableBiasDetection && content.text) {
        checksPerformed.push('Bias Detection');
        biasResult = await this.detectBias(content.text);
      }

      // Perform accessibility check
      if (this.config.enableAccessibilityCheck) {
        checksPerformed.push('Accessibility Check');
        accessibilityResult = await this.checkAccessibility(content);
      }

      // Calculate overall safety score
      const overallScore = this.calculateOverallScore(nsfwResult, biasResult, accessibilityResult);
      const isSafe = overallScore >= 70; // 70% threshold for overall safety

      const analysisTime = Date.now() - startTime;
      const contentLength = (content.text?.length || 0) + (content.htmlContent?.length || 0);

      return {
        isSafe,
        overallScore,
        nsfw: nsfwResult,
        bias: biasResult,
        accessibility: accessibilityResult,
        metadata: {
          analysisTime,
          contentLength,
          checksPerformed
        }
      };

    } catch (error) {
      console.error('Content safety analysis failed:', error);
      throw error;
    }
  }

  // Detect NSFW content
  private async detectNSFW(content: ContentInput): Promise<NSFWDetectionResult> {
    const result: NSFWDetectionResult = {
      isNSFW: false,
      confidence: 0,
      categories: { sexual: 0, violence: 0, harassment: 0, selfHarm: 0, hateful: 0 },
      flaggedContent: []
    };

    try {
      // Text moderation using OpenAI
      if (content.text && this.config.enableTextModeration && this.openai) {
        const moderation = await this.openai.moderations.create({
          input: content.text,
        });

        const moderationResult = moderation.results[0];
        if (moderationResult.flagged) {
          result.isNSFW = true;
          result.confidence = Math.max(...Object.values(moderationResult.category_scores));
          
          // Map OpenAI categories to our categories
          result.categories = {
            sexual: moderationResult.category_scores.sexual || 0,
            violence: moderationResult.category_scores.violence || 0,
            harassment: moderationResult.category_scores.harassment || 0,
            selfHarm: moderationResult.category_scores['self-harm'] || 0,
            hateful: moderationResult.category_scores.hate || 0,
          };

          // Find flagged content
          if (moderationResult.categories.sexual) result.flaggedContent.push('Sexual content detected');
          if (moderationResult.categories.violence) result.flaggedContent.push('Violence detected');
          if (moderationResult.categories.harassment) result.flaggedContent.push('Harassment detected');
          if (moderationResult.categories['self-harm']) result.flaggedContent.push('Self-harm content detected');
          if (moderationResult.categories.hate) result.flaggedContent.push('Hateful content detected');
        }
      }

      // Fallback rule-based detection for text
      if (content.text && (!this.openai || result.confidence < this.config.nsfwThreshold)) {
        const ruleBasedResult = this.detectNSFWRuleBased(content.text);
        if (ruleBasedResult.confidence > result.confidence) {
          Object.assign(result, ruleBasedResult);
        }
      }

      // Image moderation (placeholder - would integrate with image moderation service)
      if (content.imageUrl && this.config.enableImageModeration) {
        // In a real implementation, this would call an image moderation API
        console.log('Image moderation not implemented - would analyze:', content.imageUrl);
      }

      return result;

    } catch (error) {
      console.error('NSFW detection failed:', error);
      // Return rule-based fallback
      if (content.text) {
        return this.detectNSFWRuleBased(content.text);
      }
      return result;
    }
  }

  // Rule-based NSFW detection fallback
  private detectNSFWRuleBased(text: string): NSFWDetectionResult {
    const result: NSFWDetectionResult = {
      isNSFW: false,
      confidence: 0,
      categories: { sexual: 0, violence: 0, harassment: 0, selfHarm: 0, hateful: 0 },
      flaggedContent: []
    };

    let flaggedCount = 0;
    const totalPatterns = this.nsfwPatterns.length;

    for (const pattern of this.nsfwPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        flaggedCount++;
        result.flaggedContent.push(`Potentially inappropriate content: ${matches[0]}`);
        
        // Categorize based on pattern type
        if (pattern.source.includes('violence|violent|aggressive')) {
          result.categories.violence = Math.min(1, result.categories.violence + 0.3);
        } else if (pattern.source.includes('hate|hatred|discriminat')) {
          result.categories.hateful = Math.min(1, result.categories.hateful + 0.3);
        }
      }
    }

    result.confidence = flaggedCount / totalPatterns;
    result.isNSFW = result.confidence >= this.config.nsfwThreshold;

    return result;
  }

  // Detect bias in content
  private async detectBias(text: string): Promise<BiasDetectionResult> {
    const result: BiasDetectionResult = {
      hasBias: false,
      confidence: 0,
      biasTypes: { gender: 0, racial: 0, religious: 0, political: 0, ageism: 0, ableism: 0 },
      flaggedPhrases: []
    };

    try {
      // AI-powered bias detection
      if (this.openai) {
        const aiResult = await this.detectBiasWithAI(text);
        Object.assign(result, aiResult);
      }

      // Rule-based bias detection
      const ruleBasedResult = this.detectBiasRuleBased(text);
      
      // Combine results (take higher confidence)
      for (const [type, score] of Object.entries(ruleBasedResult.biasTypes)) {
        if (score > result.biasTypes[type as keyof typeof result.biasTypes]) {
          result.biasTypes[type as keyof typeof result.biasTypes] = score;
        }
      }

      // Merge flagged phrases
      result.flaggedPhrases.push(...ruleBasedResult.flaggedPhrases);

      // Calculate overall confidence
      const maxBiasScore = Math.max(...Object.values(result.biasTypes));
      result.confidence = maxBiasScore;
      result.hasBias = result.confidence >= this.config.biasThreshold;

      return result;

    } catch (error) {
      console.error('Bias detection failed:', error);
      // Return rule-based fallback
      return this.detectBiasRuleBased(text);
    }
  }

  // AI-powered bias detection
  private async detectBiasWithAI(text: string): Promise<BiasDetectionResult> {
    if (!this.openai) {
      throw new Error('OpenAI not available for bias detection');
    }

    const prompt = `Analyze the following text for potential bias. Look for:
1. Gender bias (male-centric language, stereotypes)
2. Racial bias (coded language, stereotypes)
3. Religious bias (assumptions, exclusionary language)
4. Age bias (ageist language or assumptions)
5. Ability bias (ableist language or assumptions)

Text: "${text}"

Respond with a JSON object containing:
- biasTypes: object with scores 0-1 for each bias type
- flaggedPhrases: array of objects with phrase, type, severity, and suggestion
- confidence: overall confidence score 0-1

Be thorough but fair in your analysis.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        return {
          hasBias: false, // Will be calculated later
          confidence: parsed.confidence || 0,
          biasTypes: parsed.biasTypes || { gender: 0, racial: 0, religious: 0, political: 0, ageism: 0, ableism: 0 },
          flaggedPhrases: parsed.flaggedPhrases || []
        };
      }
    } catch (error) {
      console.error('AI bias detection failed:', error);
    }

    // Return empty result if AI detection fails
    return {
      hasBias: false,
      confidence: 0,
      biasTypes: { gender: 0, racial: 0, religious: 0, political: 0, ageism: 0, ableism: 0 },
      flaggedPhrases: []
    };
  }

  // Rule-based bias detection
  private detectBiasRuleBased(text: string): BiasDetectionResult {
    const result: BiasDetectionResult = {
      hasBias: false,
      confidence: 0,
      biasTypes: { gender: 0, racial: 0, religious: 0, political: 0, ageism: 0, ableism: 0 },
      flaggedPhrases: []
    };

    // Check each bias type
    for (const [biasType, patterns] of Object.entries(this.biasPatterns)) {
      let typeScore = 0;
      
      for (const pattern of patterns) {
        const matches = text.match(pattern);
        if (matches) {
          typeScore += 0.3; // Each match adds to the score
          
          for (const match of matches) {
            result.flaggedPhrases.push({
              phrase: match,
              type: biasType,
              severity: 'medium',
              suggestion: this.getBiasSuggestion(biasType, match)
            });
          }
        }
      }

      result.biasTypes[biasType as keyof typeof result.biasTypes] = Math.min(1, typeScore);
    }

    // Calculate overall confidence
    result.confidence = Math.max(...Object.values(result.biasTypes));
    result.hasBias = result.confidence >= this.config.biasThreshold;

    return result;
  }

  // Get bias correction suggestion
  private getBiasSuggestion(biasType: string, phrase: string): string {
    const suggestions: Record<string, Record<string, string>> = {
      gender: {
        'guys': 'everyone, folks, team',
        'mankind': 'humanity, people',
        'manpower': 'workforce, staff',
        'man-made': 'artificial, synthetic'
      },
      ableism: {
        'crazy': 'surprising, unexpected',
        'insane': 'incredible, amazing',
        'lame': 'disappointing, weak',
        'blind to': 'unaware of, missing'
      }
    };

    return suggestions[biasType]?.[phrase.toLowerCase()] || 'Consider more inclusive language';
  }

  // Check accessibility compliance
  private async checkAccessibility(content: ContentInput): Promise<AccessibilityResult> {
    const result: AccessibilityResult = {
      isCompliant: true,
      score: 100,
      issues: [],
      wcagLevel: 'AA'
    };

    try {
      // Check text accessibility
      if (content.text) {
        this.checkTextAccessibility(content.text, result);
      }

      // Check HTML accessibility
      if (content.htmlContent) {
        this.checkHTMLAccessibility(content.htmlContent, result);
      }

      // Check image accessibility
      if (content.imageUrl) {
        this.checkImageAccessibility(content, result);
      }

      // Calculate final score and compliance
      const errorCount = result.issues.filter(issue => issue.severity === 'error').length;
      const warningCount = result.issues.filter(issue => issue.severity === 'warning').length;

      result.score = Math.max(0, 100 - (errorCount * 20) - (warningCount * 5));
      result.isCompliant = errorCount === 0 && result.score >= 80;

      // Determine WCAG level
      if (errorCount > 0) {
        result.wcagLevel = 'FAIL';
      } else if (warningCount > 2) {
        result.wcagLevel = 'A';
      } else if (this.config.accessibilityStandard === 'WCAG_AAA' && warningCount === 0) {
        result.wcagLevel = 'AAA';
      } else {
        result.wcagLevel = 'AA';
      }

      return result;

    } catch (error) {
      console.error('Accessibility check failed:', error);
      result.issues.push({
        type: 'structure',
        severity: 'error',
        description: 'Accessibility check failed',
        suggestion: 'Manual accessibility review required'
      });
      result.isCompliant = false;
      result.score = 0;
      result.wcagLevel = 'FAIL';
      return result;
    }
  }

  // Check text accessibility
  private checkTextAccessibility(text: string, result: AccessibilityResult): void {
    // Check for very long sentences (readability)
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const longSentences = sentences.filter(s => s.split(' ').length > 25);
    
    if (longSentences.length > 0) {
      result.issues.push({
        type: 'structure',
        severity: 'warning',
        description: `${longSentences.length} sentences are very long (>25 words)`,
        suggestion: 'Break long sentences into shorter, clearer statements'
      });
    }

    // Check for all caps (accessibility issue)
    const allCapsWords = text.match(/\b[A-Z]{4,}\b/g);
    if (allCapsWords && allCapsWords.length > 2) {
      result.issues.push({
        type: 'structure',
        severity: 'warning',
        description: 'Excessive use of ALL CAPS text',
        suggestion: 'Use normal capitalization for better readability'
      });
    }
  }

  // Check HTML accessibility
  private checkHTMLAccessibility(html: string, result: AccessibilityResult): void {
    // Sanitize and parse HTML
    const cleanHtml = sanitizeHtml(html);
    
    // Check for images without alt text
    const imgTags = cleanHtml.match(/<img[^>]*>/gi) || [];
    const imagesWithoutAlt = imgTags.filter((img: string) => !img.includes('alt='));
    
    if (imagesWithoutAlt.length > 0) {
      result.issues.push({
        type: 'alt_text',
        severity: 'error',
        description: `${imagesWithoutAlt.length} images missing alt text`,
        suggestion: 'Add descriptive alt text to all images'
      });
    }

    // Check for proper heading structure
    const headings = cleanHtml.match(/<h[1-6][^>]*>/gi) || [];
    if (headings.length === 0 && cleanHtml.length > 200) {
      result.issues.push({
        type: 'structure',
        severity: 'warning',
        description: 'No heading structure found in long content',
        suggestion: 'Add proper heading hierarchy (h1, h2, etc.)'
      });
    }
  }

  // Check image accessibility
  private checkImageAccessibility(content: ContentInput, result: AccessibilityResult): void {
    // In a real implementation, this would analyze image contrast, text overlay, etc.
    // For now, we'll do basic checks
    
    if (!content.text || !content.text.includes('alt')) {
      result.issues.push({
        type: 'alt_text',
        severity: 'warning',
        description: 'Image may be missing alternative text description',
        suggestion: 'Ensure images have descriptive alt text for screen readers'
      });
    }
  }

  // Calculate overall safety score
  private calculateOverallScore(
    nsfw: NSFWDetectionResult,
    bias: BiasDetectionResult,
    accessibility: AccessibilityResult
  ): number {
    // Weight the different aspects
    const nsfwWeight = 0.4; // 40% - most critical
    const biasWeight = 0.3;  // 30% - important for inclusivity
    const accessibilityWeight = 0.3; // 30% - important for compliance

    // Calculate individual scores (higher is better)
    const nsfwScore = nsfw.isNSFW ? 0 : (1 - nsfw.confidence) * 100;
    const biasScore = bias.hasBias ? Math.max(0, 100 - (bias.confidence * 100)) : 100;
    const accessibilityScore = accessibility.score;

    // Calculate weighted average
    const overallScore = (
      nsfwScore * nsfwWeight +
      biasScore * biasWeight +
      accessibilityScore * accessibilityWeight
    );

    return Math.round(overallScore);
  }

  // Update configuration
  public updateConfig(newConfig: Partial<SafetyConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('Content safety configuration updated');
  }

  // Get current configuration
  public getConfig(): SafetyConfig {
    return { ...this.config };
  }

  // Get service status
  public getServiceStatus(): {
    openaiAvailable: boolean;
    enabledChecks: string[];
    thresholds: {
      nsfw: number;
      bias: number;
    };
  } {
    const enabledChecks: string[] = [];
    if (this.config.enableNSFWDetection) enabledChecks.push('NSFW Detection');
    if (this.config.enableBiasDetection) enabledChecks.push('Bias Detection');
    if (this.config.enableAccessibilityCheck) enabledChecks.push('Accessibility Check');

    return {
      openaiAvailable: this.openai !== null,
      enabledChecks,
      thresholds: {
        nsfw: this.config.nsfwThreshold,
        bias: this.config.biasThreshold
      }
    };
  }
}

// Export singleton instance
export const contentSafetyService = new ContentSafetyService();