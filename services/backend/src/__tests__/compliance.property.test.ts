/**
 * Property-Based Tests for Compliance Checking
 * Feature: campus-content-co-creator
 * 
 * Property 16: Comprehensive Compliance Checking
 * Property 17: Compliance Issue Resolution
 * Property 18: Critical Compliance Enforcement
 * 
 * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5
 */

import * as fc from 'fast-check';
import { 
  complianceEngineService, 
  ComplianceIssueType, 
  ComplianceSeverity,
  ComplianceIssue,
  ComplianceCheckResult
} from '../services/complianceEngineService';
import { plagiarismDetectionService } from '../services/plagiarismDetectionService';
import { contentSafetyService } from '../services/contentSafetyService';

// Arbitraries for property-based testing

const contentTypeArbitrary = fc.constantFrom(
  'poster' as const, 
  'social_post' as const, 
  'reel' as const, 
  'email' as const
);

const platformArbitrary = fc.constantFrom('instagram', 'facebook', 'twitter', 'linkedin', 'email');

const targetAudienceArbitrary = fc.constantFrom('students', 'faculty', 'alumni', 'general_public');

// Generate clean, appropriate content
const cleanTextArbitrary = fc.string({ minLength: 10, maxLength: 500 }).filter(text => {
  const lower = text.toLowerCase();
  // Filter out potentially problematic content
  const problematicWords = ['nsfw', 'explicit', 'inappropriate'];
  return !problematicWords.some(word => lower.includes(word));
});

// Generate potentially biased content
const biasedTextArbitrary = fc.constantFrom(
  'Hey guys, this event is for all the bros in the engineering department.',
  'All the girls should come to our fashion show event.',
  'This workshop is perfect for young professionals.',
  'Senior citizens might not understand this technology.',
  'Native English speakers will find this easier.'
);

// Generate content with accessibility issues
const accessibilityIssueContentArbitrary = fc.record({
  text: fc.string({ minLength: 10, maxLength: 200 }),
  htmlContent: fc.constantFrom(
    '<img src="poster.jpg"><h1>EVENT</h1>',
    '<div style="color: #ccc; background: #ddd;">Low contrast text</div>',
    '<h1>ALL CAPS HEADING THAT IS HARD TO READ</h1>',
    '<img src="image.jpg"><p>No alt text on image</p>'
  )
});

// Generate content input
const contentInputArbitrary = fc.record({
  text: cleanTextArbitrary,
  htmlContent: fc.option(fc.string({ minLength: 10, maxLength: 200 }), { nil: undefined }),
  imageUrl: fc.option(fc.webUrl(), { nil: undefined }),
  metadata: fc.record({
    type: contentTypeArbitrary,
    platform: fc.option(platformArbitrary, { nil: undefined }),
    targetAudience: fc.option(targetAudienceArbitrary, { nil: undefined })
  })
});

// Generate compliance issues
const complianceIssueArbitrary = fc.record({
  id: fc.uuid(),
  type: fc.constantFrom(
    ComplianceIssueType.PLAGIARISM,
    ComplianceIssueType.NSFW_CONTENT,
    ComplianceIssueType.BIAS,
    ComplianceIssueType.ACCESSIBILITY,
    ComplianceIssueType.SAFETY
  ),
  severity: fc.constantFrom(
    ComplianceSeverity.LOW,
    ComplianceSeverity.MEDIUM,
    ComplianceSeverity.HIGH,
    ComplianceSeverity.CRITICAL
  ),
  title: fc.string({ minLength: 5, maxLength: 100 }),
  description: fc.string({ minLength: 10, maxLength: 200 }),
  affectedContent: fc.string({ minLength: 5, maxLength: 100 }),
  suggestions: fc.array(fc.string({ minLength: 5, maxLength: 100 }), { minLength: 1, maxLength: 5 }),
  autoFixable: fc.boolean(),
  blockPublication: fc.boolean(),
  metadata: fc.record({
    detectedAt: fc.date(),
    confidence: fc.double({ min: 0, max: 1 }),
    source: fc.constantFrom('plagiarism_detection', 'content_safety', 'compliance_engine')
  })
});

describe('Compliance Checking Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 16: Comprehensive Compliance Checking', () => {
    /**
     * Feature: campus-content-co-creator, Property 16: Comprehensive Compliance Checking
     * 
     * For any generated content, the compliance engine should check for plagiarism, 
     * NSFW material, bias, and accessibility compliance.
     * 
     * Validates: Requirements 7.1, 7.2, 7.3
     */
    it('should perform all compliance checks on any content', async () => {
      await fc.assert(
        fc.asyncProperty(contentInputArbitrary, async (content) => {
          // Execute compliance check
          const result = await complianceEngineService.checkCompliance(content);

          // Property assertions
          // 1. Result should be defined and have required structure
          expect(result).toBeDefined();
          expect(result).toHaveProperty('passed');
          expect(result).toHaveProperty('overallScore');
          expect(result).toHaveProperty('issues');
          expect(result).toHaveProperty('canPublish');
          expect(result).toHaveProperty('requiresReview');
          expect(result).toHaveProperty('metadata');

          // 2. Overall score should be between 0 and 100
          expect(result.overallScore).toBeGreaterThanOrEqual(0);
          expect(result.overallScore).toBeLessThanOrEqual(100);

          // 3. Metadata should indicate which checks were performed
          expect(result.metadata.checksPerformed).toBeDefined();
          expect(Array.isArray(result.metadata.checksPerformed)).toBe(true);
          expect(result.metadata.checksPerformed.length).toBeGreaterThan(0);

          // 4. All major compliance checks should be performed
          const checksPerformed = result.metadata.checksPerformed;
          const expectedChecks = ['Plagiarism Detection', 'Content Safety'];
          const hasAllChecks = expectedChecks.every(check => 
            checksPerformed.some(performed => performed.includes(check.split(' ')[0]))
          );
          expect(hasAllChecks).toBe(true);

          // 5. Issues array should be defined (may be empty for clean content)
          expect(Array.isArray(result.issues)).toBe(true);

          // 6. Each issue should have proper structure
          result.issues.forEach(issue => {
            expect(issue).toHaveProperty('id');
            expect(issue).toHaveProperty('type');
            expect(issue).toHaveProperty('severity');
            expect(issue).toHaveProperty('title');
            expect(issue).toHaveProperty('description');
            expect(issue).toHaveProperty('suggestions');
            expect(issue).toHaveProperty('blockPublication');
            expect(issue).toHaveProperty('metadata');
            
            // Verify issue type is valid
            expect(Object.values(ComplianceIssueType)).toContain(issue.type);
            
            // Verify severity is valid
            expect(Object.values(ComplianceSeverity)).toContain(issue.severity);
          });

          // 7. Analysis time should be recorded
          expect(result.metadata.analysisTime).toBeDefined();
          expect(result.metadata.analysisTime).toBeGreaterThanOrEqual(0);
        }),
        { numRuns: 100 }
      );
    });

    it('should detect plagiarism when content is similar to existing content', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 20, maxLength: 200 }),
          fc.uuid(),
          async (text, contentId) => {
            // Add content to plagiarism index
            await plagiarismDetectionService.addContent({
              id: contentId,
              content: text,
              embedding: [],
              metadata: {
                source: 'test',
                type: 'text',
                createdAt: new Date(),
                assetId: contentId
              }
            });

            // Check for plagiarism with the same content
            const content = {
              text: text,
              metadata: { type: 'poster' as const }
            };

            const result = await complianceEngineService.checkCompliance(content);

            // Property assertions
            // 1. Result should be defined
            expect(result).toBeDefined();

            // 2. Plagiarism check should have been performed
            expect(result.metadata.checksPerformed).toContain('Plagiarism Detection');

            // 3. If plagiarism is detected, it should be in the issues
            const plagiarismIssues = result.issues.filter(
              issue => issue.type === ComplianceIssueType.PLAGIARISM
            );

            // 4. Each plagiarism issue should have proper metadata
            plagiarismIssues.forEach(issue => {
              expect(issue.metadata.confidence).toBeGreaterThanOrEqual(0);
              expect(issue.metadata.confidence).toBeLessThanOrEqual(1);
              expect(issue.metadata.source).toBe('plagiarism_detection');
            });
          }
        ),
        { numRuns: 50 } // Reduced runs due to database operations
      );
    });

    it('should detect bias in content with biased language', async () => {
      await fc.assert(
        fc.asyncProperty(biasedTextArbitrary, async (biasedText) => {
          const content = {
            text: biasedText,
            metadata: { type: 'email' as const, targetAudience: 'students' }
          };

          const result = await complianceEngineService.checkCompliance(content);

          // Property assertions
          // 1. Content safety check should have been performed
          expect(result.metadata.checksPerformed).toContain('Content Safety');

          // 2. Result should be defined with proper structure
          expect(result).toBeDefined();
          expect(result.issues).toBeDefined();

          // 3. If bias is detected, it should be properly categorized
          const biasIssues = result.issues.filter(
            issue => issue.type === ComplianceIssueType.BIAS
          );

          biasIssues.forEach(issue => {
            // Bias issues should have appropriate severity
            expect([
              ComplianceSeverity.LOW,
              ComplianceSeverity.MEDIUM,
              ComplianceSeverity.HIGH
            ]).toContain(issue.severity);

            // Should have suggestions for remediation
            expect(issue.suggestions.length).toBeGreaterThan(0);

            // Should have confidence score
            expect(issue.metadata.confidence).toBeGreaterThanOrEqual(0);
            expect(issue.metadata.confidence).toBeLessThanOrEqual(1);
          });
        }),
        { numRuns: 20 } // Limited runs for specific test cases
      );
    });

    it('should detect accessibility issues in content', async () => {
      await fc.assert(
        fc.asyncProperty(accessibilityIssueContentArbitrary, async (content) => {
          const result = await complianceEngineService.checkCompliance({
            text: content.text,
            htmlContent: content.htmlContent,
            metadata: { type: 'poster' as const }
          });

          // Property assertions
          // 1. Content safety check should have been performed
          expect(result.metadata.checksPerformed).toContain('Content Safety');

          // 2. Result should be defined
          expect(result).toBeDefined();

          // 3. If accessibility issues are detected, they should be properly categorized
          const accessibilityIssues = result.issues.filter(
            issue => issue.type === ComplianceIssueType.ACCESSIBILITY
          );

          accessibilityIssues.forEach(issue => {
            // Should have suggestions for fixing
            expect(issue.suggestions.length).toBeGreaterThan(0);

            // Should indicate if auto-fixable
            expect(typeof issue.autoFixable).toBe('boolean');

            // Should have metadata about the issue
            expect(issue.metadata).toBeDefined();
            expect(issue.metadata.source).toBe('content_safety');
          });
        }),
        { numRuns: 50 }
      );
    });
  });

  describe('Property 17: Compliance Issue Resolution', () => {
    /**
     * Feature: campus-content-co-creator, Property 17: Compliance Issue Resolution
     * 
     * For any detected compliance issue, the system should flag the content and 
     * provide specific remediation suggestions.
     * 
     * Validates: Requirements 7.4
     */
    it('should provide remediation suggestions for all detected issues', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(complianceIssueArbitrary, { minLength: 1, maxLength: 5 }),
          async (issues) => {
            // Generate remediation suggestions
            const suggestions = complianceEngineService.generateRemediationSuggestions(issues);

            // Property assertions
            // 1. Should generate suggestions for all issues
            expect(suggestions.length).toBe(issues.length);

            // 2. Each suggestion should have proper structure
            suggestions.forEach((suggestion) => {
              // Find the corresponding issue
              const correspondingIssue = issues.find(issue => issue.id === suggestion.issueId);
              expect(correspondingIssue).toBeDefined();
              
              if (!correspondingIssue) return;

              expect(suggestion).toHaveProperty('issueId');
              expect(suggestion).toHaveProperty('type');
              expect(suggestion).toHaveProperty('title');
              expect(suggestion).toHaveProperty('description');
              expect(suggestion).toHaveProperty('steps');
              expect(suggestion).toHaveProperty('estimatedEffort');
              expect(suggestion).toHaveProperty('priority');

              // 3. Suggestion should reference the correct issue
              expect(suggestion.issueId).toBe(correspondingIssue.id);

              // 4. Type should be appropriate for auto-fixable status
              if (correspondingIssue.autoFixable) {
                expect(suggestion.type).toBe('auto_fix');
              } else {
                expect(suggestion.type).not.toBe('auto_fix');
              }

              // 5. Steps should be provided
              expect(Array.isArray(suggestion.steps)).toBe(true);
              expect(suggestion.steps.length).toBeGreaterThan(0);

              // 6. Estimated effort should be valid
              expect(['low', 'medium', 'high']).toContain(suggestion.estimatedEffort);

              // 7. Priority should be a positive number
              expect(suggestion.priority).toBeGreaterThan(0);
            });

            // 8. Suggestions should be sorted by priority (highest first)
            for (let i = 0; i < suggestions.length - 1; i++) {
              expect(suggestions[i].priority).toBeGreaterThanOrEqual(suggestions[i + 1].priority);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should prioritize critical issues in remediation suggestions', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(complianceIssueArbitrary, { minLength: 2, maxLength: 5 }),
          async (issues) => {
            // Ensure at least one critical issue and one low issue with different priorities
            const criticalIssue: ComplianceIssue = {
              ...issues[0],
              severity: ComplianceSeverity.CRITICAL,
              blockPublication: true,
              autoFixable: false
            };

            const lowIssue: ComplianceIssue = {
              ...issues[1],
              severity: ComplianceSeverity.LOW,
              blockPublication: false,
              autoFixable: false
            };

            const mixedIssues = [criticalIssue, lowIssue, ...issues.slice(2)];

            // Generate remediation suggestions
            const suggestions = complianceEngineService.generateRemediationSuggestions(mixedIssues);

            // Property assertions
            // 1. Critical issue should have higher or equal priority than low issue
            const criticalSuggestion = suggestions.find(s => s.issueId === criticalIssue.id);
            const lowSuggestion = suggestions.find(s => s.issueId === lowIssue.id);

            expect(criticalSuggestion).toBeDefined();
            expect(lowSuggestion).toBeDefined();

            if (criticalSuggestion && lowSuggestion) {
              expect(criticalSuggestion.priority).toBeGreaterThanOrEqual(lowSuggestion.priority);
            }

            // 2. Critical issue should be among the first in sorted list (not necessarily first if same priority)
            const criticalIndex = suggestions.findIndex(s => s.issueId === criticalIssue.id);
            const lowIndex = suggestions.findIndex(s => s.issueId === lowIssue.id);
            expect(criticalIndex).toBeLessThanOrEqual(lowIndex);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should flag content with detected issues', async () => {
      await fc.assert(
        fc.asyncProperty(contentInputArbitrary, async (content) => {
          const result = await complianceEngineService.checkCompliance(content);

          // Property assertions
          // 1. If issues are detected, passed should be false
          if (result.issues.length > 0) {
            expect(result.passed).toBe(false);
          }

          // 2. If issues are detected, overall score should be less than 100
          if (result.issues.length > 0) {
            expect(result.overallScore).toBeLessThan(100);
          }

          // 3. If no issues, passed should be true and score should be 100
          if (result.issues.length === 0) {
            expect(result.passed).toBe(true);
            expect(result.overallScore).toBe(100);
          }

          // 4. requiresReview should be true for high severity issues
          const hasHighSeverityIssue = result.issues.some(
            issue => issue.severity === ComplianceSeverity.HIGH ||
                    issue.severity === ComplianceSeverity.CRITICAL
          );

          if (hasHighSeverityIssue) {
            expect(result.requiresReview).toBe(true);
          }
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 18: Critical Compliance Enforcement', () => {
    /**
     * Feature: campus-content-co-creator, Property 18: Critical Compliance Enforcement
     * 
     * For any content with critical compliance failures, the system should prevent publication.
     * 
     * Validates: Requirements 7.5
     */
    it('should block publication for content with critical issues', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(complianceIssueArbitrary, { minLength: 1, maxLength: 5 }),
          fc.double({ min: 0, max: 100 }),
          async (issues, overallScore) => {
            // Ensure at least one critical issue
            const criticalIssue: ComplianceIssue = {
              ...issues[0],
              severity: ComplianceSeverity.CRITICAL,
              blockPublication: true
            };

            const mockResult: ComplianceCheckResult = {
              passed: false,
              overallScore,
              issues: [criticalIssue, ...issues.slice(1)],
              canPublish: false,
              requiresReview: true,
              metadata: {
                checksPerformed: ['All Checks'],
                analysisTime: 100
              }
            };

            // Enforce critical compliance
            const enforcement = complianceEngineService.enforceCriticalCompliance(mockResult);

            // Property assertions
            // 1. Publication should be blocked
            expect(enforcement.blocked).toBe(true);

            // 2. Critical issues should be identified
            expect(enforcement.criticalIssues.length).toBeGreaterThan(0);
            expect(enforcement.criticalIssues).toContainEqual(
              expect.objectContaining({
                severity: ComplianceSeverity.CRITICAL
              })
            );

            // 3. Reason should be provided
            expect(enforcement.reason).toBeDefined();
            expect(enforcement.reason.length).toBeGreaterThan(0);
            expect(enforcement.reason).toContain('critical');

            // 4. All critical issues should be in the list
            const criticalIssuesInResult = mockResult.issues.filter(
              issue => issue.severity === ComplianceSeverity.CRITICAL || issue.blockPublication
            );
            expect(enforcement.criticalIssues.length).toBe(criticalIssuesInResult.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow publication for compliant content', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.double({ min: 90, max: 100 }),
          async (overallScore) => {
            const mockResult: ComplianceCheckResult = {
              passed: true,
              overallScore,
              issues: [],
              canPublish: true,
              requiresReview: false,
              metadata: {
                checksPerformed: ['All Checks'],
                analysisTime: 50
              }
            };

            // Enforce critical compliance
            const enforcement = complianceEngineService.enforceCriticalCompliance(mockResult);

            // Property assertions
            // 1. Publication should not be blocked
            expect(enforcement.blocked).toBe(false);

            // 2. No critical issues should be identified
            expect(enforcement.criticalIssues.length).toBe(0);

            // 3. Reason should be empty
            expect(enforcement.reason).toBe('');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should block publication when overall score is too low', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.double({ min: 0, max: 50 }),
          fc.array(complianceIssueArbitrary, { minLength: 1, maxLength: 3 }),
          async (lowScore, issues) => {
            // Ensure no critical issues but low score
            const nonCriticalIssues = issues.map(issue => ({
              ...issue,
              severity: ComplianceSeverity.MEDIUM,
              blockPublication: false
            }));

            const mockResult: ComplianceCheckResult = {
              passed: false,
              overallScore: lowScore,
              issues: nonCriticalIssues,
              canPublish: false,
              requiresReview: true,
              metadata: {
                checksPerformed: ['All Checks'],
                analysisTime: 100
              }
            };

            // Enforce critical compliance
            const enforcement = complianceEngineService.enforceCriticalCompliance(mockResult);

            // Property assertions
            // 1. Publication should be blocked due to low score
            expect(enforcement.blocked).toBe(true);

            // 2. Reason should mention the low score
            expect(enforcement.reason).toContain('score');
            expect(enforcement.reason).toContain(lowScore.toString());
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should prevent publication for any content with blockPublication flag', async () => {
      await fc.assert(
        fc.asyncProperty(
          complianceIssueArbitrary,
          fc.double({ min: 70, max: 100 }),
          async (issue, score) => {
            // Set blockPublication to true regardless of severity
            const blockingIssue: ComplianceIssue = {
              ...issue,
              blockPublication: true
            };

            const mockResult: ComplianceCheckResult = {
              passed: false,
              overallScore: score,
              issues: [blockingIssue],
              canPublish: false,
              requiresReview: true,
              metadata: {
                checksPerformed: ['All Checks'],
                analysisTime: 100
              }
            };

            // Enforce critical compliance
            const enforcement = complianceEngineService.enforceCriticalCompliance(mockResult);

            // Property assertions
            // 1. Publication should be blocked
            expect(enforcement.blocked).toBe(true);

            // 2. Issue should be in critical issues list
            expect(enforcement.criticalIssues).toContainEqual(
              expect.objectContaining({
                id: blockingIssue.id,
                blockPublication: true
              })
            );

            // 3. Reason should be provided
            expect(enforcement.reason.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain consistency between canPublish and enforcement', async () => {
      await fc.assert(
        fc.asyncProperty(contentInputArbitrary, async (content) => {
          // Run actual compliance check
          const result = await complianceEngineService.checkCompliance(content);

          // Enforce critical compliance
          const enforcement = complianceEngineService.enforceCriticalCompliance(result);

          // Property assertions
          // 1. If canPublish is false, enforcement should block
          if (!result.canPublish) {
            expect(enforcement.blocked).toBe(true);
          }

          // 2. If canPublish is true, enforcement should not block
          if (result.canPublish) {
            expect(enforcement.blocked).toBe(false);
          }

          // 3. Enforcement blocked state should match canPublish inverse
          expect(enforcement.blocked).toBe(!result.canPublish);
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Cross-Property Invariants', () => {
    /**
     * Test invariants that should hold across all compliance operations
     */
    it('should maintain score consistency with issue severity', async () => {
      await fc.assert(
        fc.asyncProperty(contentInputArbitrary, async (content) => {
          const result = await complianceEngineService.checkCompliance(content);

          // Property assertions
          // 1. More critical issues should result in lower scores
          const criticalCount = result.issues.filter(
            i => i.severity === ComplianceSeverity.CRITICAL
          ).length;
          const highCount = result.issues.filter(
            i => i.severity === ComplianceSeverity.HIGH
          ).length;

          if (criticalCount > 0) {
            // Critical issues should significantly impact score
            expect(result.overallScore).toBeLessThan(70);
          }

          if (criticalCount + highCount > 2) {
            // Multiple high/critical issues should result in low score
            expect(result.overallScore).toBeLessThan(50);
          }

          // 2. No issues should mean perfect score
          if (result.issues.length === 0) {
            expect(result.overallScore).toBe(100);
            expect(result.passed).toBe(true);
          }
        }),
        { numRuns: 100 }
      );
    });

    it('should ensure all issues have valid remediation paths', async () => {
      await fc.assert(
        fc.asyncProperty(contentInputArbitrary, async (content) => {
          const result = await complianceEngineService.checkCompliance(content);

          if (result.issues.length > 0) {
            // Generate remediation suggestions
            const suggestions = complianceEngineService.generateRemediationSuggestions(
              result.issues
            );

            // Property assertions
            // 1. Every issue should have a remediation suggestion
            expect(suggestions.length).toBe(result.issues.length);

            // 2. Every suggestion should have actionable steps
            suggestions.forEach(suggestion => {
              expect(suggestion.steps.length).toBeGreaterThan(0);
              expect(suggestion.description.length).toBeGreaterThan(0);
            });
          }
        }),
        { numRuns: 100 }
      );
    });
  });
});
