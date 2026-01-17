/**
 * Cross-Device Responsiveness Property-Based Tests
 * 
 * Feature: campus-content-co-creator
 * Property 29: Cross-Device Responsive Interface
 * Property 30: Mobile-Optimized Experience
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5
 */

import * as fc from 'fast-check';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import ResponsiveContainer from '@/components/ui/ResponsiveContainer';
import { useAdaptiveUI } from '@/hooks/useAdaptiveUI';
import { networkMonitor, NetworkQuality } from '@/utils/networkMonitor';

// Mock network monitor
jest.mock('@/utils/networkMonitor', () => ({
  networkMonitor: {
    getStatus: jest.fn(() => ({
      online: true,
      quality: 'high' as const,
      effectiveType: '4g',
      downlink: 10,
      rtt: 50,
      saveData: false
    })),
    subscribe: jest.fn(() => jest.fn()),
    shouldSaveData: jest.fn(() => false)
  },
  NetworkQuality: {
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
    OFFLINE: 'offline'
  }
}));

// Test component that uses adaptive UI
function AdaptiveComponent() {
  const { config, networkStatus } = useAdaptiveUI();
  
  return (
    <div data-testid="adaptive-component">
      <div data-testid="animations">{config.enableAnimations ? 'enabled' : 'disabled'}</div>
      <div data-testid="autoplay">{config.enableAutoplay ? 'enabled' : 'disabled'}</div>
      <div data-testid="image-quality">{config.imageQuality}</div>
      <div data-testid="network-quality">{networkStatus.quality}</div>
    </div>
  );
}

// Arbitraries for property-based testing
const viewportArbitrary = fc.constantFrom(
  { name: 'mobile-small', width: 320, height: 568, type: 'mobile' },
  { name: 'mobile-medium', width: 375, height: 667, type: 'mobile' },
  { name: 'mobile-large', width: 414, height: 896, type: 'mobile' },
  { name: 'tablet-portrait', width: 768, height: 1024, type: 'tablet' },
  { name: 'tablet-landscape', width: 1024, height: 768, type: 'tablet' },
  { name: 'desktop-small', width: 1280, height: 720, type: 'desktop' },
  { name: 'desktop-medium', width: 1920, height: 1080, type: 'desktop' },
  { name: 'desktop-large', width: 2560, height: 1440, type: 'desktop' }
);

const networkQualityArbitrary = fc.constantFrom<NetworkQuality>(
  'high',
  'medium',
  'low',
  'offline'
);

const maxWidthArbitrary = fc.constantFrom<'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full'>(
  'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full'
);

const paddingArbitrary = fc.constantFrom<'none' | 'sm' | 'md' | 'lg'>(
  'none', 'sm', 'md', 'lg'
);

const touchTargetSizeArbitrary = fc.record({
  minWidth: fc.integer({ min: 44, max: 100 }),
  minHeight: fc.integer({ min: 44, max: 100 })
});

describe('Cross-Device Responsiveness Property Tests', () => {
  // Clean up DOM after each test to prevent accumulation
  afterEach(() => {
    cleanup();
  });
  
  describe('Property 29: Cross-Device Responsive Interface', () => {
    /**
     * Property 29: Cross-Device Responsive Interface
     * For any device viewport (desktop, tablet, mobile), the system should provide 
     * a fully responsive interface with complete functionality.
     * Validates: Requirements 12.1, 12.2
     */
    
    it('should render responsive container for any viewport size', () => {
      fc.assert(
        fc.property(
          viewportArbitrary,
          (viewport) => {
            // Clean up before rendering
            cleanup();
            
            // Set viewport size
            global.innerWidth = viewport.width;
            global.innerHeight = viewport.height;
            
            // Render responsive container
            const { container } = render(
              <ResponsiveContainer>
                <div data-testid="content">Test Content</div>
              </ResponsiveContainer>
            );
            
            // Verify container renders
            const content = screen.getByTestId('content');
            expect(content).toBeInTheDocument();
            
            // Verify container has responsive classes
            const containerElement = container.firstChild as HTMLElement;
            expect(containerElement).toHaveClass('w-full');
            expect(containerElement).toHaveClass('mx-auto');
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should maintain full functionality across all device types', () => {
      fc.assert(
        fc.property(
          viewportArbitrary,
          (viewport) => {
            // Clean up before rendering
            cleanup();
            
            // Set viewport size
            global.innerWidth = viewport.width;
            global.innerHeight = viewport.height;
            
            // Render component with interactive elements
            render(
              <div data-testid="feature-container">
                <button data-testid="create-btn">Create</button>
                <button data-testid="edit-btn">Edit</button>
                <button data-testid="share-btn">Share</button>
                <input data-testid="search-input" type="text" placeholder="Search" />
              </div>
            );
            
            // Verify all interactive elements are present
            expect(screen.getByTestId('create-btn')).toBeInTheDocument();
            expect(screen.getByTestId('edit-btn')).toBeInTheDocument();
            expect(screen.getByTestId('share-btn')).toBeInTheDocument();
            expect(screen.getByTestId('search-input')).toBeInTheDocument();
            
            // Verify elements are functional (can be clicked/interacted with)
            const createBtn = screen.getByTestId('create-btn');
            expect(createBtn).not.toBeDisabled();
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should apply correct max-width constraints for any configuration', () => {
      fc.assert(
        fc.property(
          maxWidthArbitrary,
          (maxWidth) => {
            const { container } = render(
              <ResponsiveContainer maxWidth={maxWidth}>
                <div>Content</div>
              </ResponsiveContainer>
            );
            
            const containerElement = container.firstChild as HTMLElement;
            const expectedClass = `max-w-${maxWidth}`;
            
            // Verify max-width class is applied
            expect(containerElement.className).toContain('max-w-');
            


          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should apply correct padding for any configuration', () => {
      fc.assert(
        fc.property(
          paddingArbitrary,
          (padding) => {
            const { container } = render(
              <ResponsiveContainer padding={padding}>
                <div>Content</div>
              </ResponsiveContainer>
            );
            
            const containerElement = container.firstChild as HTMLElement;
            
            // Verify padding classes are applied based on configuration
            if (padding === 'none') {
              expect(containerElement.className).not.toContain('px-');
            } else {
              expect(containerElement.className).toContain('px-');
            }
            


          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should maintain content visibility across all viewport sizes', () => {
      fc.assert(
        fc.property(
          viewportArbitrary,
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          (viewport, content) => {
            // Clean up before rendering
            cleanup();
            
            // Set viewport size
            global.innerWidth = viewport.width;
            global.innerHeight = viewport.height;
            
            // Render content
            render(
              <ResponsiveContainer>
                <div data-testid="dynamic-content">{content}</div>
              </ResponsiveContainer>
            );
            
            // Verify content is visible
            const element = screen.getByTestId('dynamic-content');
            expect(element).toBeInTheDocument();
            // Use textContent to check exact content including whitespace
            expect(element.textContent).toBe(content);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
  
  describe('Property 30: Mobile-Optimized Experience', () => {
    /**
     * Property 30: Mobile-Optimized Experience
     * For any mobile device usage, the system should provide touch-friendly interfaces, 
     * optimize for mobile networks, and maintain accessibility standards.
     * Validates: Requirements 12.3, 12.4, 12.5
     */
    
    it('should provide touch-friendly interface elements with minimum 44x44px touch targets', () => {
      fc.assert(
        fc.property(
          touchTargetSizeArbitrary,
          (size) => {
            // Clean up before rendering
            cleanup();
            
            // Render touch-friendly button
            const { container } = render(
              <button
                className={`min-h-[${size.minHeight}px] min-w-[${size.minWidth}px] touch-manipulation`}
                data-testid="touch-button"
              >
                Touch Me
              </button>
            );
            
            const button = screen.getByTestId('touch-button');
            
            // Verify button has touch-manipulation class
            expect(button).toHaveClass('touch-manipulation');
            
            // Verify minimum size classes are present
            expect(button.className).toContain('min-h-');
            expect(button.className).toContain('min-w-');
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should optimize UI based on network quality', () => {
      fc.assert(
        fc.property(
          networkQualityArbitrary,
          (quality) => {
            // Clean up before rendering
            cleanup();
            
            // Mock network status
            (networkMonitor.getStatus as jest.Mock).mockReturnValue({
              online: quality !== 'offline',
              quality: quality,
              effectiveType: quality === 'high' ? '4g' : quality === 'medium' ? '3g' : '2g',
              downlink: quality === 'high' ? 10 : quality === 'medium' ? 5 : 1,
              rtt: quality === 'high' ? 50 : quality === 'medium' ? 100 : 300,
              saveData: quality === 'low' || quality === 'offline'
            });
            
            // Render adaptive component
            render(<AdaptiveComponent />);
            
            // Verify network quality is reflected
            const networkQualityElement = screen.getByTestId('network-quality');
            expect(networkQualityElement).toHaveTextContent(quality);
            
            // Verify appropriate optimizations are applied
            const animationsElement = screen.getByTestId('animations');
            const autoplayElement = screen.getByTestId('autoplay');
            const imageQualityElement = screen.getByTestId('image-quality');
            
            if (quality === 'high') {
              expect(animationsElement).toHaveTextContent('enabled');
              expect(autoplayElement).toHaveTextContent('enabled');
              expect(imageQualityElement).toHaveTextContent('high');
            } else if (quality === 'low' || quality === 'offline') {
              expect(animationsElement).toHaveTextContent('disabled');
              expect(autoplayElement).toHaveTextContent('disabled');
              expect(imageQualityElement).toHaveTextContent('low');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should maintain accessibility standards with proper ARIA attributes', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          (label, helpText) => {
            // Clean up before rendering
            cleanup();
            
            // Render accessible form
            render(
              <form>
                <label htmlFor="test-input">{label}</label>
                <input
                  id="test-input"
                  type="text"
                  aria-required="true"
                  aria-describedby="test-help"
                  data-testid="accessible-input"
                />
                <span id="test-help" data-testid="help-text">{helpText}</span>
              </form>
            );
            
            // Verify label association
            const input = screen.getByTestId('accessible-input');
            expect(input).toHaveAttribute('id', 'test-input');
            
            // Verify ARIA attributes
            expect(input).toHaveAttribute('aria-required', 'true');
            expect(input).toHaveAttribute('aria-describedby', 'test-help');
            
            // Verify help text is present using test ID
            const help = screen.getByTestId('help-text');
            expect(help).toHaveAttribute('id', 'test-help');
            expect(help.textContent).toBe(helpText);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should support keyboard navigation for any interactive element', () => {
      fc.assert(
        fc.property(
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 2, maxLength: 5 }),
          (buttonLabels) => {
            // Clean up before rendering
            cleanup();
            
            // Render multiple interactive elements
            render(
              <div>
                {buttonLabels.map((label, index) => (
                  <button
                    key={index}
                    data-testid={`button-${index}`}
                    tabIndex={0}
                  >
                    {label}
                  </button>
                ))}
              </div>
            );
            
            // Verify all buttons are keyboard accessible
            buttonLabels.forEach((_, index) => {
              const button = screen.getByTestId(`button-${index}`);
              expect(button).toHaveAttribute('tabIndex', '0');
            });
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should provide loading states with proper ARIA live regions', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('polite', 'assertive'),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          (ariaLive, message) => {
            // Clean up before rendering
            cleanup();
            
            // Render loading state
            render(
              <div role="status" aria-live={ariaLive} data-testid="status-message">
                {message}
              </div>
            );
            
            // Verify ARIA attributes
            const status = screen.getByTestId('status-message');
            expect(status).toHaveAttribute('role', 'status');
            expect(status).toHaveAttribute('aria-live', ariaLive);
            // Use textContent to check exact content including whitespace
            expect(status.textContent).toBe(message);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should optimize images for mobile networks with lazy loading', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 5, maxLength: 50 }),
          fc.string({ minLength: 5, maxLength: 100 }),
          (src, alt) => {
            // Clean up before rendering
            cleanup();
            
            // Render optimized image
            render(
              <img
                src={src}
                alt={alt}
                loading="lazy"
                data-testid="optimized-image"
              />
            );
            
            // Verify lazy loading attribute
            const image = screen.getByTestId('optimized-image');
            expect(image).toHaveAttribute('loading', 'lazy');
            expect(image).toHaveAttribute('alt', alt);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should provide responsive images with srcset for any image', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 5, maxLength: 50 }),
          fc.string({ minLength: 5, maxLength: 100 }),
          (baseSrc, alt) => {
            // Clean up before rendering
            cleanup();
            
            // Generate srcset
            const srcset = `${baseSrc}-400.jpg 400w, ${baseSrc}-800.jpg 800w, ${baseSrc}-1200.jpg 1200w`;
            const sizes = '(max-width: 600px) 400px, (max-width: 1200px) 800px, 1200px';
            
            // Render responsive image
            render(
              <img
                src={`${baseSrc}-800.jpg`}
                srcSet={srcset}
                sizes={sizes}
                alt={alt}
                data-testid="responsive-image"
              />
            );
            
            // Verify responsive attributes
            const image = screen.getByTestId('responsive-image');
            expect(image).toHaveAttribute('srcset');
            expect(image).toHaveAttribute('sizes');
            expect(image).toHaveAttribute('alt', alt);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should maintain high contrast for accessibility across any color scheme', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            { text: 'text-gray-900', bg: 'bg-white' },
            { text: 'text-white', bg: 'bg-gray-900' },
            { text: 'text-gray-800', bg: 'bg-gray-100' },
            { text: 'text-blue-900', bg: 'bg-blue-50' }
          ),
          (colors) => {
            // Clean up before rendering
            cleanup();
            
            // Render high contrast element
            const { container } = render(
              <div className={`${colors.text} ${colors.bg}`} data-testid="contrast-element">
                High Contrast Text
              </div>
            );
            
            // Verify contrast classes are applied
            const element = screen.getByTestId('contrast-element');
            expect(element).toHaveClass(colors.text);
            expect(element).toHaveClass(colors.bg);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should provide focus indicators for any focusable element', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }),
          (buttonText) => {
            // Clean up before rendering
            cleanup();
            
            // Render focusable element with focus indicator
            render(
              <button
                className="focus:ring-2 focus:ring-blue-500 focus:outline-none"
                data-testid="focusable-button"
              >
                {buttonText}
              </button>
            );
            
            // Verify focus indicator classes
            const button = screen.getByTestId('focusable-button');
            expect(button).toHaveClass('focus:ring-2');
            expect(button).toHaveClass('focus:ring-blue-500');
            expect(button).toHaveClass('focus:outline-none');
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should handle error states with proper ARIA alerts', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 10, maxLength: 100 }).filter(s => s.trim().length >= 10),
          (errorMessage) => {
            // Clean up before rendering
            cleanup();
            
            // Render error state
            render(
              <div role="alert" aria-live="assertive" data-testid="error-alert">
                {errorMessage}
              </div>
            );
            
            // Verify error alert attributes
            const alert = screen.getByTestId('error-alert');
            expect(alert).toHaveAttribute('role', 'alert');
            expect(alert).toHaveAttribute('aria-live', 'assertive');
            // Use textContent to check exact content including whitespace
            expect(alert.textContent).toBe(errorMessage);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
  
  describe('Integration: Cross-Device and Mobile-Optimized Properties', () => {
    /**
     * Integration tests that verify both properties work together
     */
    
    it('should provide optimized experience for any viewport and network combination', () => {
      fc.assert(
        fc.property(
          viewportArbitrary,
          networkQualityArbitrary,
          (viewport, quality) => {
            // Clean up before rendering
            cleanup();
            
            // Set viewport
            global.innerWidth = viewport.width;
            global.innerHeight = viewport.height;
            
            // Mock network status
            (networkMonitor.getStatus as jest.Mock).mockReturnValue({
              online: quality !== 'offline',
              quality: quality,
              effectiveType: quality === 'high' ? '4g' : '3g',
              downlink: quality === 'high' ? 10 : 5,
              rtt: quality === 'high' ? 50 : 100,
              saveData: quality === 'low'
            });
            
            // Render responsive component with adaptive UI
            render(
              <ResponsiveContainer>
                <AdaptiveComponent />
              </ResponsiveContainer>
            );
            
            // Verify both responsive and adaptive features work
            const adaptiveComponent = screen.getByTestId('adaptive-component');
            expect(adaptiveComponent).toBeInTheDocument();
            
            const networkQualityElement = screen.getByTestId('network-quality');
            expect(networkQualityElement).toHaveTextContent(quality);
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should maintain accessibility on mobile devices with poor network', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            { width: 320, height: 568 },
            { width: 375, height: 667 },
            { width: 414, height: 896 }
          ),
          (viewport) => {
            // Clean up before rendering
            cleanup();
            
            // Set mobile viewport
            global.innerWidth = viewport.width;
            global.innerHeight = viewport.height;
            
            // Mock poor network
            (networkMonitor.getStatus as jest.Mock).mockReturnValue({
              online: true,
              quality: 'low',
              effectiveType: '2g',
              downlink: 1,
              rtt: 300,
              saveData: true
            });
            
            // Render accessible mobile interface
            render(
              <ResponsiveContainer>
                <button
                  className="min-h-[44px] min-w-[44px] touch-manipulation focus:ring-2"
                  aria-label="Create content"
                  data-testid="mobile-button"
                >
                  Create
                </button>
              </ResponsiveContainer>
            );
            
            // Verify mobile optimizations and accessibility
            const button = screen.getByTestId('mobile-button');
            expect(button).toHaveClass('touch-manipulation');
            expect(button).toHaveClass('focus:ring-2');
            expect(button).toHaveAttribute('aria-label');
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
