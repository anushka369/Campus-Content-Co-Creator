import { plagiarismDetectionService, PlagiarismDetectionResult } from './plagiarismDetectionService';
import { contentSafetyService, ContentSafetyResult, ContentInput } from './contentSafetyService';
import { Asset } from '../models/Asset';
import { ContentBrief } from '../models/ContentBrief';

// Compliance issue severity levels
export enum ComplianceSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// Compliance issue types
export enum ComplianceIssueType {
  PLAGIARISM = 'plagiarism',
  NSFW_CONTENT = 'nsfw_content',
  BIAS = 'bias',
  ACCESSIBILITY = 'accessibility',
  SAFETY = 'safety',
  POLICY_VIOLATION = 'policy_violation'
}

// Compliance issue interface
export interface ComplianceIssue {
  id: string;
  type: ComplianceIssueType;
  severity: ComplianceSeverity;
  title: string;
  description: string;
  affectedContent: string;
  suggestions: string[];
  autoFixable: boolean;
  blockPublication: boolean;
  metadata: {
    detectedAt: Date;
    confidence: number;
    source: string;
    additionalData?: any;
  };
}

// Compliance check result
export interface ComplianceCheckResult {
  passed: boolean;
  overallScore: number;
  issues: ComplianceIssue[];
  canPublish: boolean;
  requiresReview: boolean;
  metadata: {
    checksPerformed: string[];
    analysisTime: number;
    contentId?: string;
    briefId?: string;
  };
}

// Compliance remediation suggestion
export interface RemediationSuggestion {
  issueId: string;
  type: 'auto_fix' | 'manual_fix' | 'content_replacement' | 'review_required';
  title: string;
  description: string;
  steps: string[];
  estimatedEffort: 'low' | 'medium' | 'high';
  priority: number;
}

// Compliance analytics data
export interface ComplianceAnalytics {
  totalChecks: number;
  passRate: number;
  commonIssues: Array<{
    type: ComplianceIssueType;
    count: number;
    percentage: number;
  }>;
  severityDistribution: Record<ComplianceSeverity, number>;
  trendsOverTime: Array<{
    date: string;
    checks: number;
    issues: number;
    passRate: number;
  }>;
  topRemediationSuggestions: Array<{
    suggestion: string;
    usage: number;
    effectiveness: number;
  }>;
}

// Compliance Engine Configuration
export interface ComplianceEngineConfig {
  enablePlagiarismCheck: boolean;
  enableSafetyCheck: boolean;
  enableAccessibilityCheck: boolean;
  enableBiasCheck: boolean;
  criticalIssueThreshold: number;
  publicationBlockThreshold: number;
  autoRemediationEnabled: boolean;
  requireReviewThreshold: number;
}

// Main Compliance Engine Service
export class ComplianceEngineService {
  private config: ComplianceEngineConfig;
  private analytics: Map<string, any> = new Map();
  private issueHistory: ComplianceIssue[] = [];

  constructor(config?: Partial<ComplianceEngineConfig>) {
    this.config = {
      enablePlagiarismCheck: true,
      enableSafetyCheck: true,
      enableAccessibilityCheck: true,
      enableBiasCheck: true,
      criticalIssueThreshold: 0.8,
      publicationBlockThreshold: 0.9,
      autoRemediationEnabled: true,
      requireReviewThreshold: 0.7,
      ...config
    };
  }

  // Comprehensive compliance check for content
  public async checkCompliance(
    content: ContentInput,
    assetId?: string,
    briefId?: string
  ): Promise<ComplianceCheckResult> {
    const startTime = Date.now();
    const checksPerformed: string[] = [];
    const issues: ComplianceIssue[] = [];

    try {
      // Plagiarism check
      if (this.config.enablePlagiarismCheck && content.text) {
        checksPerformed.push('Plagiarism Detection');
        const plagiarismIssues = await this.checkPlagiarism(content.text, assetId);
        issues.push(...plagiarismIssues);
      }

      // Content safety check
      if (this.config.enableSafetyCheck) {
        checksPerformed.push('Content Safety');
        const safetyIssues = await this.checkContentSafety(content);
        issues.push(...safetyIssues);
      }

      // Calculate overall compliance score
      const overallScore = this.calculateComplianceScore(issues);
      
      // Determine publication status
      const criticalIssues = issues.filter(issue => 
        issue.severity === ComplianceSeverity.CRITICAL ||
        (issue.severity === ComplianceSeverity.HIGH && issue.blockPublication)
      );
      
      const canPublish = criticalIssues.length === 0 && 
                        overallScore >= (this.config.publicationBlockThreshold * 100);
      
      const requiresReview = overallScore < (this.config.requireReviewThreshold * 100) ||
                            issues.some(issue => issue.severity === ComplianceSeverity.HIGH);

      // Store issues in history for analytics
      this.issueHistory.push(...issues);

      const analysisTime = Date.now() - startTime;

      const result: ComplianceCheckResult = {
        passed: issues.length === 0,
        overallScore,
        issues,
        canPublish,
        requiresReview,
        metadata: {
          checksPerformed,
          analysisTime,
          contentId: assetId,
          briefId
        }
      };

      // Update analytics
      this.updateAnalytics(result);

      return result;

    } catch (error) {
      console.error('Compliance check failed:', error);
      
      // Return failed result with error issue
      const errorIssue: ComplianceIssue = {
        id: this.generateIssueId(),
        type: ComplianceIssueType.POLICY_VIOLATION,
        severity: ComplianceSeverity.CRITICAL,
        title: 'Compliance Check Failed',
        description: `Compliance analysis failed: ${error instanceof Error ? error.message : String(error)}`,
        affectedContent: content.text?.substring(0, 100) || 'Unknown content',
        suggestions: ['Manual review required', 'Contact system administrator'],
        autoFixable: false,
        blockPublication: true,
        metadata: {
          detectedAt: new Date(),
          confidence: 1.0,
          source: 'compliance_engine',
          additionalData: { error: error instanceof Error ? error.message : String(error) }
        }
      };

      return {
        passed: false,
        overallScore: 0,
        issues: [errorIssue],
        canPublish: false,
        requiresReview: true,
        metadata: {
          checksPerformed: ['Error Handling'],
          analysisTime: Date.now() - startTime,
          contentId: assetId,
          briefId
        }
      };
    }
  }

  // Check for plagiarism issues
  private async checkPlagiarism(text: string, excludeId?: string): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];

    try {
      const excludeIds = excludeId ? [excludeId] : [];
      const result: PlagiarismDetectionResult = await plagiarismDetectionService.checkPlagiarism(text, excludeIds);

      if (result.isPlagiarized) {
        const severity = this.determinePlagiarismSeverity(result.confidence);
        
        const issue: ComplianceIssue = {
          id: this.generateIssueId(),
          type: ComplianceIssueType.PLAGIARISM,
          severity,
          title: 'Potential Plagiarism Detected',
          description: `Content shows ${(result.confidence * 100).toFixed(1)}% similarity to existing content`,
          affectedContent: text.substring(0, 200),
          suggestions: this.generatePlagiarismSuggestions(result),
          autoFixable: false,
          blockPublication: severity === ComplianceSeverity.CRITICAL,
          metadata: {
            detectedAt: new Date(),
            confidence: result.confidence,
            source: 'plagiarism_detection',
            additionalData: {
              similarContent: result.similarContent.slice(0, 3), // Top 3 matches
              threshold: result.threshold
            }
          }
        };

        issues.push(issue);
      }

      return issues;

    } catch (error) {
      console.error('Plagiarism check failed:', error);
      return [{
        id: this.generateIssueId(),
        type: ComplianceIssueType.PLAGIARISM,
        severity: ComplianceSeverity.MEDIUM,
        title: 'Plagiarism Check Failed',
        description: 'Unable to complete plagiarism analysis',
        affectedContent: text.substring(0, 100),
        suggestions: ['Manual plagiarism review required'],
        autoFixable: false,
        blockPublication: false,
        metadata: {
          detectedAt: new Date(),
          confidence: 0,
          source: 'plagiarism_detection',
          additionalData: { error: error instanceof Error ? error.message : String(error) }
        }
      }];
    }
  }

  // Check for content safety issues
  private async checkContentSafety(content: ContentInput): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];

    try {
      const result: ContentSafetyResult = await contentSafetyService.analyzeContent(content);

      // NSFW issues
      if (result.nsfw.isNSFW) {
        const issue: ComplianceIssue = {
          id: this.generateIssueId(),
          type: ComplianceIssueType.NSFW_CONTENT,
          severity: this.determineSafetySeverity(result.nsfw.confidence),
          title: 'Inappropriate Content Detected',
          description: `Content flagged for: ${result.nsfw.flaggedContent.join(', ')}`,
          affectedContent: content.text?.substring(0, 200) || 'Image content',
          suggestions: this.generateNSFWSuggestions(result.nsfw),
          autoFixable: false,
          blockPublication: true,
          metadata: {
            detectedAt: new Date(),
            confidence: result.nsfw.confidence,
            source: 'content_safety',
            additionalData: { categories: result.nsfw.categories }
          }
        };
        issues.push(issue);
      }

      // Bias issues
      if (result.bias.hasBias) {
        const issue: ComplianceIssue = {
          id: this.generateIssueId(),
          type: ComplianceIssueType.BIAS,
          severity: this.determineBiasSeverity(result.bias.confidence),
          title: 'Potential Bias Detected',
          description: `Bias detected in: ${Object.entries(result.bias.biasTypes)
            .filter(([_, score]) => score > 0.3)
            .map(([type, _]) => type)
            .join(', ')}`,
          affectedContent: content.text?.substring(0, 200) || 'Content',
          suggestions: this.generateBiasSuggestions(result.bias),
          autoFixable: true,
          blockPublication: result.bias.confidence > 0.8,
          metadata: {
            detectedAt: new Date(),
            confidence: result.bias.confidence,
            source: 'content_safety',
            additionalData: { 
              biasTypes: result.bias.biasTypes,
              flaggedPhrases: result.bias.flaggedPhrases
            }
          }
        };
        issues.push(issue);
      }

      // Accessibility issues
      if (!result.accessibility.isCompliant) {
        const issue: ComplianceIssue = {
          id: this.generateIssueId(),
          type: ComplianceIssueType.ACCESSIBILITY,
          severity: this.determineAccessibilitySeverity(result.accessibility.score),
          title: 'Accessibility Issues Found',
          description: `${result.accessibility.issues.length} accessibility issues detected`,
          affectedContent: content.text?.substring(0, 200) || 'Content structure',
          suggestions: this.generateAccessibilitySuggestions(result.accessibility),
          autoFixable: result.accessibility.issues.some(issue => 
            issue.type === 'alt_text' || issue.type === 'contrast'
          ),
          blockPublication: result.accessibility.wcagLevel === 'FAIL',
          metadata: {
            detectedAt: new Date(),
            confidence: (100 - result.accessibility.score) / 100,
            source: 'content_safety',
            additionalData: { 
              wcagLevel: result.accessibility.wcagLevel,
              issues: result.accessibility.issues
            }
          }
        };
        issues.push(issue);
      }

      return issues;

    } catch (error) {
      console.error('Content safety check failed:', error);
      return [{
        id: this.generateIssueId(),
        type: ComplianceIssueType.SAFETY,
        severity: ComplianceSeverity.MEDIUM,
        title: 'Safety Check Failed',
        description: 'Unable to complete content safety analysis',
        affectedContent: content.text?.substring(0, 100) || 'Unknown content',
        suggestions: ['Manual safety review required'],
        autoFixable: false,
        blockPublication: false,
        metadata: {
          detectedAt: new Date(),
          confidence: 0,
          source: 'content_safety',
          additionalData: { error: error instanceof Error ? error.message : String(error) }
        }
      }];
    }
  }

  // Generate remediation suggestions for issues
  public generateRemediationSuggestions(issues: ComplianceIssue[]): RemediationSuggestion[] {
    const suggestions: RemediationSuggestion[] = [];

    for (const issue of issues) {
      const suggestion: RemediationSuggestion = {
        issueId: issue.id,
        type: issue.autoFixable ? 'auto_fix' : 'manual_fix',
        title: `Fix ${issue.title}`,
        description: this.getRemediationDescription(issue),
        steps: this.getRemediationSteps(issue),
        estimatedEffort: this.getEstimatedEffort(issue),
        priority: this.getRemediationPriority(issue)
      };

      suggestions.push(suggestion);
    }

    // Sort by priority (higher priority first)
    return suggestions.sort((a, b) => b.priority - a.priority);
  }

  // Enforce critical compliance (prevent publication)
  public enforceCriticalCompliance(result: ComplianceCheckResult): {
    blocked: boolean;
    reason: string;
    criticalIssues: ComplianceIssue[];
  } {
    const criticalIssues = result.issues.filter(issue => 
      issue.severity === ComplianceSeverity.CRITICAL || issue.blockPublication
    );

    const blocked = criticalIssues.length > 0 || !result.canPublish;
    
    let reason = '';
    if (blocked) {
      if (criticalIssues.length > 0) {
        reason = `Publication blocked due to ${criticalIssues.length} critical compliance issue(s): ${
          criticalIssues.map(issue => issue.title).join(', ')
        }`;
      } else {
        reason = `Publication blocked due to low compliance score: ${result.overallScore}%`;
      }
    }

    return {
      blocked,
      reason,
      criticalIssues
    };
  }

  // Get compliance analytics
  public getComplianceAnalytics(timeRange?: { start: Date; end: Date }): ComplianceAnalytics {
    let filteredIssues = this.issueHistory;
    
    if (timeRange) {
      filteredIssues = this.issueHistory.filter(issue => 
        issue.metadata.detectedAt >= timeRange.start && 
        issue.metadata.detectedAt <= timeRange.end
      );
    }

    const totalChecks = this.analytics.get('totalChecks') || 0;
    const passedChecks = this.analytics.get('passedChecks') || 0;
    const passRate = totalChecks > 0 ? (passedChecks / totalChecks) * 100 : 100;

    // Count issues by type
    const issueTypeCounts = new Map<ComplianceIssueType, number>();
    const severityCounts = new Map<ComplianceSeverity, number>();

    for (const issue of filteredIssues) {
      issueTypeCounts.set(issue.type, (issueTypeCounts.get(issue.type) || 0) + 1);
      severityCounts.set(issue.severity, (severityCounts.get(issue.severity) || 0) + 1);
    }

    const commonIssues = Array.from(issueTypeCounts.entries())
      .map(([type, count]) => ({
        type,
        count,
        percentage: (count / filteredIssues.length) * 100
      }))
      .sort((a, b) => b.count - a.count);

    const severityDistribution: Record<ComplianceSeverity, number> = {
      [ComplianceSeverity.LOW]: severityCounts.get(ComplianceSeverity.LOW) || 0,
      [ComplianceSeverity.MEDIUM]: severityCounts.get(ComplianceSeverity.MEDIUM) || 0,
      [ComplianceSeverity.HIGH]: severityCounts.get(ComplianceSeverity.HIGH) || 0,
      [ComplianceSeverity.CRITICAL]: severityCounts.get(ComplianceSeverity.CRITICAL) || 0,
    };

    return {
      totalChecks,
      passRate,
      commonIssues,
      severityDistribution,
      trendsOverTime: [], // Would be populated from historical data
      topRemediationSuggestions: [] // Would be populated from usage data
    };
  }

  // Helper methods for severity determination
  private determinePlagiarismSeverity(confidence: number): ComplianceSeverity {
    if (confidence >= 0.95) return ComplianceSeverity.CRITICAL;
    if (confidence >= 0.85) return ComplianceSeverity.HIGH;
    if (confidence >= 0.7) return ComplianceSeverity.MEDIUM;
    return ComplianceSeverity.LOW;
  }

  private determineSafetySeverity(confidence: number): ComplianceSeverity {
    if (confidence >= 0.9) return ComplianceSeverity.CRITICAL;
    if (confidence >= 0.7) return ComplianceSeverity.HIGH;
    if (confidence >= 0.5) return ComplianceSeverity.MEDIUM;
    return ComplianceSeverity.LOW;
  }

  private determineBiasSeverity(confidence: number): ComplianceSeverity {
    if (confidence >= 0.8) return ComplianceSeverity.HIGH;
    if (confidence >= 0.6) return ComplianceSeverity.MEDIUM;
    return ComplianceSeverity.LOW;
  }

  private determineAccessibilitySeverity(score: number): ComplianceSeverity {
    if (score < 50) return ComplianceSeverity.CRITICAL;
    if (score < 70) return ComplianceSeverity.HIGH;
    if (score < 85) return ComplianceSeverity.MEDIUM;
    return ComplianceSeverity.LOW;
  }

  // Helper methods for generating suggestions
  private generatePlagiarismSuggestions(result: PlagiarismDetectionResult): string[] {
    const suggestions = [
      'Rewrite the content in your own words',
      'Add proper citations if referencing existing work',
      'Use quotation marks for direct quotes'
    ];

    if (result.similarContent.length > 0) {
      suggestions.push(`Review similarity with: ${result.similarContent[0].content.substring(0, 50)}...`);
    }

    return suggestions;
  }

  private generateNSFWSuggestions(nsfw: any): string[] {
    return [
      'Remove inappropriate language or imagery',
      'Use more professional terminology',
      'Consider your target audience',
      'Review content guidelines'
    ];
  }

  private generateBiasSuggestions(bias: any): string[] {
    const suggestions = ['Use more inclusive language'];
    
    if (bias.flaggedPhrases.length > 0) {
      suggestions.push(...bias.flaggedPhrases.map((phrase: any) => 
        `Replace "${phrase.phrase}" with ${phrase.suggestion || 'more inclusive alternative'}`
      ));
    }

    return suggestions;
  }

  private generateAccessibilitySuggestions(accessibility: any): string[] {
    const suggestions = [];
    
    for (const issue of accessibility.issues) {
      suggestions.push(issue.suggestion);
    }

    if (suggestions.length === 0) {
      suggestions.push('Review accessibility guidelines', 'Add alt text to images', 'Ensure proper color contrast');
    }

    return suggestions;
  }

  // Helper methods for remediation
  private getRemediationDescription(issue: ComplianceIssue): string {
    switch (issue.type) {
      case ComplianceIssueType.PLAGIARISM:
        return 'Rewrite content to ensure originality and proper attribution';
      case ComplianceIssueType.NSFW_CONTENT:
        return 'Remove or replace inappropriate content';
      case ComplianceIssueType.BIAS:
        return 'Replace biased language with inclusive alternatives';
      case ComplianceIssueType.ACCESSIBILITY:
        return 'Fix accessibility issues to meet WCAG standards';
      default:
        return 'Address the identified compliance issue';
    }
  }

  private getRemediationSteps(issue: ComplianceIssue): string[] {
    return issue.suggestions.length > 0 ? issue.suggestions : [
      'Review the flagged content',
      'Apply suggested changes',
      'Re-run compliance check',
      'Verify issue resolution'
    ];
  }

  private getEstimatedEffort(issue: ComplianceIssue): 'low' | 'medium' | 'high' {
    if (issue.autoFixable) return 'low';
    if (issue.severity === ComplianceSeverity.CRITICAL) return 'high';
    return 'medium';
  }

  private getRemediationPriority(issue: ComplianceIssue): number {
    const severityPriority = {
      [ComplianceSeverity.CRITICAL]: 100,
      [ComplianceSeverity.HIGH]: 75,
      [ComplianceSeverity.MEDIUM]: 50,
      [ComplianceSeverity.LOW]: 25
    };

    let priority = severityPriority[issue.severity];
    
    if (issue.blockPublication) priority += 25;
    if (issue.autoFixable) priority += 10;

    return priority;
  }

  // Utility methods
  private calculateComplianceScore(issues: ComplianceIssue[]): number {
    if (issues.length === 0) return 100;

    const severityWeights = {
      [ComplianceSeverity.CRITICAL]: 40,
      [ComplianceSeverity.HIGH]: 25,
      [ComplianceSeverity.MEDIUM]: 15,
      [ComplianceSeverity.LOW]: 5
    };

    const totalDeduction = issues.reduce((sum, issue) => 
      sum + severityWeights[issue.severity], 0
    );

    return Math.max(0, 100 - totalDeduction);
  }

  private generateIssueId(): string {
    return `issue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private updateAnalytics(result: ComplianceCheckResult): void {
    const totalChecks = (this.analytics.get('totalChecks') || 0) + 1;
    const passedChecks = (this.analytics.get('passedChecks') || 0) + (result.passed ? 1 : 0);
    
    this.analytics.set('totalChecks', totalChecks);
    this.analytics.set('passedChecks', passedChecks);
    this.analytics.set('lastCheck', new Date());
  }

  // Configuration methods
  public updateConfig(newConfig: Partial<ComplianceEngineConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getConfig(): ComplianceEngineConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const complianceEngineService = new ComplianceEngineService();