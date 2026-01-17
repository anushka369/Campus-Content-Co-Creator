import BrandKit, { LogoAsset, ColorSpec, TypographySpec } from '../models/BrandKit';
import { ValidationError } from '../utils/validation';

// Brand application interfaces
export interface BrandApplicationOptions {
  apply_colors?: boolean;
  apply_typography?: boolean;
  apply_logos?: boolean;
  preserve_layout?: boolean;
  accessibility_check?: boolean;
}

export interface ContentAsset {
  id: string;
  type: 'poster' | 'social_post' | 'reel' | 'email';
  content_data: any; // Canvas/SVG data or text content
  metadata?: Record<string, any>;
}

export interface BrandedContent {
  asset: ContentAsset;
  applied_elements: {
    colors: ColorSpec[];
    typography: Partial<TypographySpec>;
    logos: LogoAsset[];
  };
  compliance_score: ComplianceScore;
  modifications: string[];
}

export interface ComplianceScore {
  overall_score: number;
  accessibility_score: number;
  brand_consistency_score: number;
  format_compliance_score: number;
  issues: ComplianceIssue[];
}

export interface ComplianceIssue {
  type: 'accessibility' | 'brand_consistency' | 'format' | 'critical';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  suggestion?: string;
  element_id?: string;
}

export interface BrandValidationResult {
  is_valid: boolean;
  accessibility_compliant: boolean;
  format_compliant: boolean;
  issues: ComplianceIssue[];
  recommendations: string[];
}

class BrandApplicationService {
  /**
   * Apply brand kit elements to content assets
   */
  async applyBrandToContent(
    clubId: string,
    assets: ContentAsset[],
    options: BrandApplicationOptions = {}
  ): Promise<BrandedContent[]> {
    try {
      // Get active brand kit for the club
      const brandKit = await BrandKit.findOne({
        where: { club_id: clubId, is_active: true },
      });

      if (!brandKit) {
        throw new ValidationError('No active brand kit found for club', 'BRAND_KIT_NOT_FOUND');
      }

      const brandedAssets: BrandedContent[] = [];

      for (const asset of assets) {
        const brandedAsset = await this.applyBrandToSingleAsset(asset, brandKit, options);
        brandedAssets.push(brandedAsset);
      }

      return brandedAssets;
    } catch (error) {
      console.error('Brand application error:', error);
      throw error;
    }
  }

  /**
   * Apply brand elements to a single content asset
   */
  private async applyBrandToSingleAsset(
    asset: ContentAsset,
    brandKit: BrandKit,
    options: BrandApplicationOptions
  ): Promise<BrandedContent> {
    const modifications: string[] = [];
    const appliedElements = {
      colors: [] as ColorSpec[],
      typography: {} as Partial<TypographySpec>,
      logos: [] as LogoAsset[],
    };

    let contentData = { ...asset.content_data };

    // Apply colors if requested
    if (options.apply_colors !== false) {
      const colorApplication = this.applyColors(contentData, brandKit.color_palette, asset.type);
      contentData = colorApplication.content;
      appliedElements.colors = colorApplication.applied_colors;
      modifications.push(...colorApplication.modifications);
    }

    // Apply typography if requested
    if (options.apply_typography !== false) {
      const typographyApplication = this.applyTypography(contentData, brandKit.typography, asset.type);
      contentData = typographyApplication.content;
      appliedElements.typography = typographyApplication.applied_typography;
      modifications.push(...typographyApplication.modifications);
    }

    // Apply logos if requested
    if (options.apply_logos !== false) {
      const logoApplication = this.applyLogos(contentData, brandKit.logos, asset.type);
      contentData = logoApplication.content;
      appliedElements.logos = logoApplication.applied_logos;
      modifications.push(...logoApplication.modifications);
    }

    // Apply tone and voice guidelines for text content
    if (asset.type === 'email' || (contentData.text_elements && contentData.text_elements.length > 0)) {
      const toneApplication = this.applyToneGuidelines(contentData, brandKit.tone_guidelines, brandKit.brand_voice);
      contentData = toneApplication.content;
      modifications.push(...toneApplication.modifications);
    }

    // Create updated asset
    const updatedAsset: ContentAsset = {
      ...asset,
      content_data: contentData,
    };

    // Perform compliance check
    const complianceScore = await this.checkCompliance(updatedAsset, brandKit, options);

    return {
      asset: updatedAsset,
      applied_elements: appliedElements,
      compliance_score: complianceScore,
      modifications,
    };
  }

  /**
   * Apply color palette to content
   */
  private applyColors(
    contentData: any,
    colorPalette: ColorSpec[],
    assetType: string
  ): { content: any; applied_colors: ColorSpec[]; modifications: string[] } {
    const modifications: string[] = [];
    const appliedColors: ColorSpec[] = [];
    let content = { ...contentData };

    // Get primary and secondary colors
    const primaryColors = colorPalette.filter(color => color.usage === 'primary');
    const secondaryColors = colorPalette.filter(color => color.usage === 'secondary');
    const accentColors = colorPalette.filter(color => color.usage === 'accent');

    // Apply colors based on asset type
    switch (assetType) {
      case 'poster':
        content = this.applyPosterColors(content, primaryColors, secondaryColors, accentColors);
        modifications.push('Applied brand colors to poster elements');
        appliedColors.push(...primaryColors, ...secondaryColors.slice(0, 2));
        break;

      case 'social_post':
        content = this.applySocialPostColors(content, primaryColors, accentColors);
        modifications.push('Applied brand colors to social post');
        appliedColors.push(...primaryColors, ...accentColors.slice(0, 1));
        break;

      case 'reel':
        content = this.applyReelColors(content, primaryColors, secondaryColors);
        modifications.push('Applied brand colors to reel storyboard');
        appliedColors.push(...primaryColors, ...secondaryColors.slice(0, 1));
        break;

      case 'email':
        content = this.applyEmailColors(content, primaryColors, secondaryColors);
        modifications.push('Applied brand colors to email template');
        appliedColors.push(...primaryColors, ...secondaryColors.slice(0, 1));
        break;
    }

    return { content, applied_colors: appliedColors, modifications };
  }

  /**
   * Apply typography to content
   */
  private applyTypography(
    contentData: any,
    typography: TypographySpec,
    assetType: string
  ): { content: any; applied_typography: Partial<TypographySpec>; modifications: string[] } {
    const modifications: string[] = [];
    let content = { ...contentData };

    // Apply primary font to headings and titles
    if (content.text_elements) {
      content.text_elements = content.text_elements.map((element: any) => {
        if (element.type === 'heading' || element.type === 'title') {
          element.font_family = typography.primary_font.family;
          element.font_weight = typography.primary_font.weights[0] || 700;
          modifications.push(`Applied primary font to ${element.type}`);
        } else if (element.type === 'body' || element.type === 'description') {
          element.font_family = typography.secondary_font?.family || typography.primary_font.family;
          element.font_weight = typography.secondary_font?.weights[0] || typography.primary_font.weights[0] || 400;
          modifications.push(`Applied body font to ${element.type}`);
        }
        return element;
      });
    }

    // Apply heading and body styles
    if (typography.heading_styles) {
      content.heading_styles = { ...content.heading_styles, ...typography.heading_styles };
    }
    if (typography.body_styles) {
      content.body_styles = { ...content.body_styles, ...typography.body_styles };
    }

    return {
      content,
      applied_typography: {
        primary_font: typography.primary_font,
        secondary_font: typography.secondary_font,
        heading_styles: typography.heading_styles,
        body_styles: typography.body_styles,
      },
      modifications,
    };
  }

  /**
   * Apply logos to content
   */
  private applyLogos(
    contentData: any,
    logos: LogoAsset[],
    assetType: string
  ): { content: any; applied_logos: LogoAsset[]; modifications: string[] } {
    const modifications: string[] = [];
    const appliedLogos: LogoAsset[] = [];
    let content = { ...contentData };

    // Get appropriate logo for asset type
    let selectedLogo: LogoAsset | undefined;

    switch (assetType) {
      case 'poster':
        selectedLogo = logos.find(logo => logo.usage === 'primary') || logos[0];
        break;
      case 'social_post':
        selectedLogo = logos.find(logo => logo.usage === 'icon') || 
                      logos.find(logo => logo.usage === 'primary') || logos[0];
        break;
      case 'reel':
        selectedLogo = logos.find(logo => logo.usage === 'monochrome') || 
                      logos.find(logo => logo.usage === 'primary') || logos[0];
        break;
      case 'email':
        selectedLogo = logos.find(logo => logo.usage === 'primary') || logos[0];
        break;
    }

    if (selectedLogo) {
      // Add logo to content
      if (!content.logo_elements) {
        content.logo_elements = [];
      }

      content.logo_elements.push({
        logo_id: selectedLogo.id,
        url: selectedLogo.url,
        position: this.getDefaultLogoPosition(assetType),
        size: this.getDefaultLogoSize(assetType, selectedLogo.dimensions),
      });

      appliedLogos.push(selectedLogo);
      modifications.push(`Applied ${selectedLogo.usage} logo to ${assetType}`);
    }

    return { content, applied_logos: appliedLogos, modifications };
  }

  /**
   * Apply tone and voice guidelines to text content
   */
  private applyToneGuidelines(
    contentData: any,
    toneGuidelines: string,
    brandVoice?: string
  ): { content: any; modifications: string[] } {
    const modifications: string[] = [];
    let content = { ...contentData };

    // Add tone metadata for AI text generation
    if (!content.generation_metadata) {
      content.generation_metadata = {};
    }

    content.generation_metadata.tone_guidelines = toneGuidelines;
    if (brandVoice) {
      content.generation_metadata.brand_voice = brandVoice;
    }

    modifications.push('Applied tone and voice guidelines to content generation');

    return { content, modifications };
  }

  /**
   * Validate brand kit for format and accessibility compliance
   */
  async validateBrandKit(brandKit: BrandKit): Promise<BrandValidationResult> {
    const issues: ComplianceIssue[] = [];
    const recommendations: string[] = [];

    // Validate color accessibility
    const colorValidation = this.validateColorAccessibility(brandKit.color_palette);
    issues.push(...colorValidation.issues);
    recommendations.push(...colorValidation.recommendations);

    // Validate logo formats
    const logoValidation = this.validateLogoFormats(brandKit.logos);
    issues.push(...logoValidation.issues);
    recommendations.push(...logoValidation.recommendations);

    // Validate typography
    const typographyValidation = this.validateTypography(brandKit.typography);
    issues.push(...typographyValidation.issues);
    recommendations.push(...typographyValidation.recommendations);

    // Calculate overall compliance
    const criticalIssues = issues.filter(issue => issue.severity === 'critical');
    const highIssues = issues.filter(issue => issue.severity === 'high');

    const isValid = criticalIssues.length === 0;
    const accessibilityCompliant = issues.filter(issue => 
      issue.type === 'accessibility' && (issue.severity === 'critical' || issue.severity === 'high')
    ).length === 0;
    const formatCompliant = issues.filter(issue => 
      issue.type === 'format' && (issue.severity === 'critical' || issue.severity === 'high')
    ).length === 0;

    return {
      is_valid: isValid,
      accessibility_compliant: accessibilityCompliant,
      format_compliant: formatCompliant,
      issues,
      recommendations,
    };
  }

  /**
   * Check compliance of branded content
   */
  private async checkCompliance(
    asset: ContentAsset,
    brandKit: BrandKit,
    options: BrandApplicationOptions
  ): Promise<ComplianceScore> {
    const issues: ComplianceIssue[] = [];

    // Check accessibility if requested
    if (options.accessibility_check !== false) {
      const accessibilityIssues = this.checkAccessibilityCompliance(asset);
      issues.push(...accessibilityIssues);
    }

    // Check brand consistency
    const brandConsistencyIssues = this.checkBrandConsistency(asset, brandKit);
    issues.push(...brandConsistencyIssues);

    // Check format compliance
    const formatIssues = this.checkFormatCompliance(asset);
    issues.push(...formatIssues);

    // Calculate scores
    const accessibilityScore = this.calculateAccessibilityScore(issues);
    const brandConsistencyScore = this.calculateBrandConsistencyScore(issues);
    const formatComplianceScore = this.calculateFormatComplianceScore(issues);
    const overallScore = (accessibilityScore + brandConsistencyScore + formatComplianceScore) / 3;

    return {
      overall_score: overallScore,
      accessibility_score: accessibilityScore,
      brand_consistency_score: brandConsistencyScore,
      format_compliance_score: formatComplianceScore,
      issues,
    };
  }

  // Helper methods for color application
  private applyPosterColors(content: any, primary: ColorSpec[], secondary: ColorSpec[], accent: ColorSpec[]): any {
    if (primary.length > 0) {
      content.background_color = primary[0].hex;
    }
    if (secondary.length > 0) {
      content.text_color = secondary[0].hex;
    }
    if (accent.length > 0) {
      content.accent_color = accent[0].hex;
    }
    return content;
  }

  private applySocialPostColors(content: any, primary: ColorSpec[], accent: ColorSpec[]): any {
    if (primary.length > 0) {
      content.primary_color = primary[0].hex;
    }
    if (accent.length > 0) {
      content.highlight_color = accent[0].hex;
    }
    return content;
  }

  private applyReelColors(content: any, primary: ColorSpec[], secondary: ColorSpec[]): any {
    if (primary.length > 0) {
      content.overlay_color = primary[0].hex;
    }
    if (secondary.length > 0) {
      content.text_overlay_color = secondary[0].hex;
    }
    return content;
  }

  private applyEmailColors(content: any, primary: ColorSpec[], secondary: ColorSpec[]): any {
    if (primary.length > 0) {
      content.header_color = primary[0].hex;
    }
    if (secondary.length > 0) {
      content.body_color = secondary[0].hex;
    }
    return content;
  }

  // Helper methods for logo positioning
  private getDefaultLogoPosition(assetType: string): { x: number; y: number } {
    switch (assetType) {
      case 'poster':
        return { x: 0.05, y: 0.05 }; // Top-left corner
      case 'social_post':
        return { x: 0.85, y: 0.05 }; // Top-right corner
      case 'reel':
        return { x: 0.05, y: 0.85 }; // Bottom-left corner
      case 'email':
        return { x: 0.5, y: 0.05 }; // Top-center
      default:
        return { x: 0.05, y: 0.05 };
    }
  }

  private getDefaultLogoSize(assetType: string, dimensions: { width: number; height: number }): { width: number; height: number } {
    const aspectRatio = dimensions.width / dimensions.height;
    
    switch (assetType) {
      case 'poster':
        return { width: 120, height: 120 / aspectRatio };
      case 'social_post':
        return { width: 80, height: 80 / aspectRatio };
      case 'reel':
        return { width: 60, height: 60 / aspectRatio };
      case 'email':
        return { width: 150, height: 150 / aspectRatio };
      default:
        return { width: 100, height: 100 / aspectRatio };
    }
  }

  // Validation helper methods
  private validateColorAccessibility(colors: ColorSpec[]): { issues: ComplianceIssue[]; recommendations: string[] } {
    const issues: ComplianceIssue[] = [];
    const recommendations: string[] = [];

    for (const color of colors) {
      // Check contrast ratios (simplified - in real implementation, use proper contrast calculation)
      const luminance = this.calculateLuminance(color.rgb);
      
      if (luminance < 0.1 && color.usage === 'primary') {
        issues.push({
          type: 'accessibility',
          severity: 'medium',
          message: `Color "${color.name}" may have insufficient contrast for primary use`,
          suggestion: 'Consider using a lighter shade or ensure sufficient contrast with background colors',
        });
      }

      // Check for color blindness accessibility
      if (color.usage === 'primary' && !color.accessibility_notes) {
        recommendations.push(`Add accessibility notes for primary color "${color.name}"`);
      }
    }

    return { issues, recommendations };
  }

  private validateLogoFormats(logos: LogoAsset[]): { issues: ComplianceIssue[]; recommendations: string[] } {
    const issues: ComplianceIssue[] = [];
    const recommendations: string[] = [];

    const supportedFormats = ['image/png', 'image/svg+xml', 'image/jpeg', 'image/webp'];
    
    for (const logo of logos) {
      if (!supportedFormats.includes(logo.format)) {
        issues.push({
          type: 'format',
          severity: 'high',
          message: `Logo "${logo.name}" has unsupported format: ${logo.format}`,
          suggestion: 'Convert to PNG, SVG, JPEG, or WebP format',
        });
      }

      // Check dimensions
      if (logo.dimensions.width < 100 || logo.dimensions.height < 100) {
        issues.push({
          type: 'format',
          severity: 'medium',
          message: `Logo "${logo.name}" has low resolution (${logo.dimensions.width}x${logo.dimensions.height})`,
          suggestion: 'Use higher resolution logo (minimum 100x100 pixels)',
        });
      }
    }

    // Check for required logo variations
    const hasMonochrome = logos.some(logo => logo.usage === 'monochrome');
    if (!hasMonochrome) {
      recommendations.push('Add a monochrome version of your logo for better versatility');
    }

    return { issues, recommendations };
  }

  private validateTypography(typography: TypographySpec): { issues: ComplianceIssue[]; recommendations: string[] } {
    const issues: ComplianceIssue[] = [];
    const recommendations: string[] = [];

    // Check font availability
    const webSafeFonts = ['Arial', 'Helvetica', 'Times New Roman', 'Georgia', 'Verdana', 'Tahoma'];
    
    if (!webSafeFonts.includes(typography.primary_font.family) && 
        (!typography.primary_font.fallbacks || typography.primary_font.fallbacks.length === 0)) {
      issues.push({
        type: 'format',
        severity: 'medium',
        message: `Primary font "${typography.primary_font.family}" may not be available on all devices`,
        suggestion: 'Add web-safe fallback fonts',
      });
    }

    // Check font weights
    if (typography.primary_font.weights.length < 2) {
      recommendations.push('Consider adding multiple font weights for better design flexibility');
    }

    return { issues, recommendations };
  }

  // Compliance checking methods
  private checkAccessibilityCompliance(asset: ContentAsset): ComplianceIssue[] {
    const issues: ComplianceIssue[] = [];

    // Check for alt text on images
    if (asset.content_data.image_elements) {
      for (const image of asset.content_data.image_elements) {
        if (!image.alt_text) {
          issues.push({
            type: 'accessibility',
            severity: 'high',
            message: 'Image missing alt text',
            suggestion: 'Add descriptive alt text for screen readers',
            element_id: image.id,
          });
        }
      }
    }

    return issues;
  }

  private checkBrandConsistency(asset: ContentAsset, brandKit: BrandKit): ComplianceIssue[] {
    const issues: ComplianceIssue[] = [];

    // Check if brand colors are used
    const usedColors = this.extractColorsFromAsset(asset);
    const brandColors = brandKit.color_palette.map(color => color.hex.toLowerCase());
    
    const nonBrandColors = usedColors.filter(color => !brandColors.includes(color.toLowerCase()));
    if (nonBrandColors.length > 0) {
      issues.push({
        type: 'brand_consistency',
        severity: 'medium',
        message: 'Asset uses colors not in brand palette',
        suggestion: 'Use only approved brand colors',
      });
    }

    return issues;
  }

  private checkFormatCompliance(asset: ContentAsset): ComplianceIssue[] {
    const issues: ComplianceIssue[] = [];

    // Check asset dimensions based on type
    const requiredDimensions = this.getRequiredDimensions(asset.type);
    if (asset.content_data.dimensions) {
      const { width, height } = asset.content_data.dimensions;
      
      if (width < requiredDimensions.min_width || height < requiredDimensions.min_height) {
        issues.push({
          type: 'format',
          severity: 'high',
          message: `Asset dimensions (${width}x${height}) below minimum requirements`,
          suggestion: `Use minimum ${requiredDimensions.min_width}x${requiredDimensions.min_height} pixels`,
        });
      }
    }

    return issues;
  }

  // Utility methods
  private calculateLuminance(rgb: { r: number; g: number; b: number }): number {
    // Simplified luminance calculation
    return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  }

  private extractColorsFromAsset(asset: ContentAsset): string[] {
    const colors: string[] = [];
    
    if (asset.content_data.background_color) {
      colors.push(asset.content_data.background_color);
    }
    if (asset.content_data.text_color) {
      colors.push(asset.content_data.text_color);
    }
    if (asset.content_data.accent_color) {
      colors.push(asset.content_data.accent_color);
    }
    
    return colors;
  }

  private getRequiredDimensions(assetType: string): { min_width: number; min_height: number } {
    switch (assetType) {
      case 'poster':
        return { min_width: 1080, min_height: 1350 };
      case 'social_post':
        return { min_width: 1080, min_height: 1080 };
      case 'reel':
        return { min_width: 1080, min_height: 1920 };
      case 'email':
        return { min_width: 600, min_height: 400 };
      default:
        return { min_width: 800, min_height: 600 };
    }
  }

  private calculateAccessibilityScore(issues: ComplianceIssue[]): number {
    const accessibilityIssues = issues.filter(issue => issue.type === 'accessibility');
    const criticalCount = accessibilityIssues.filter(issue => issue.severity === 'critical').length;
    const highCount = accessibilityIssues.filter(issue => issue.severity === 'high').length;
    const mediumCount = accessibilityIssues.filter(issue => issue.severity === 'medium').length;
    
    const penalty = (criticalCount * 30) + (highCount * 20) + (mediumCount * 10);
    return Math.max(0, 100 - penalty);
  }

  private calculateBrandConsistencyScore(issues: ComplianceIssue[]): number {
    const brandIssues = issues.filter(issue => issue.type === 'brand_consistency');
    const criticalCount = brandIssues.filter(issue => issue.severity === 'critical').length;
    const highCount = brandIssues.filter(issue => issue.severity === 'high').length;
    const mediumCount = brandIssues.filter(issue => issue.severity === 'medium').length;
    
    const penalty = (criticalCount * 25) + (highCount * 15) + (mediumCount * 8);
    return Math.max(0, 100 - penalty);
  }

  private calculateFormatComplianceScore(issues: ComplianceIssue[]): number {
    const formatIssues = issues.filter(issue => issue.type === 'format');
    const criticalCount = formatIssues.filter(issue => issue.severity === 'critical').length;
    const highCount = formatIssues.filter(issue => issue.severity === 'high').length;
    const mediumCount = formatIssues.filter(issue => issue.severity === 'medium').length;
    
    const penalty = (criticalCount * 35) + (highCount * 20) + (mediumCount * 10);
    return Math.max(0, 100 - penalty);
  }
}

export const brandApplicationService = new BrandApplicationService();
export default brandApplicationService;