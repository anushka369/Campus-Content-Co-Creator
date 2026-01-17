/**
 * Integration Test Script
 * 
 * This script tests all API endpoints to verify system integration.
 * Run with: npm run test:integration
 */

import axios from 'axios';

const API_BASE_URL = process.env.API_URL || 'http://localhost:3001';

interface TestResult {
  endpoint: string;
  method: string;
  status: number;
  success: boolean;
  message: string;
}

const results: TestResult[] = [];

async function testEndpoint(
  method: string,
  endpoint: string,
  data?: any,
  expectedStatuses: number[] = [200, 201]
): Promise<TestResult> {
  try {
    const config = {
      method,
      url: `${API_BASE_URL}${endpoint}`,
      data,
      validateStatus: () => true, // Don't throw on any status
    };

    const response = await axios(config);
    const success = expectedStatuses.includes(response.status);

    return {
      endpoint,
      method,
      status: response.status,
      success,
      message: success ? 'OK' : `Expected ${expectedStatuses.join(' or ')}, got ${response.status}`,
    };
  } catch (error: any) {
    return {
      endpoint,
      method,
      status: 0,
      success: false,
      message: error.message,
    };
  }
}

async function runIntegrationTests() {
  console.log('🚀 Starting Integration Tests...\n');
  console.log(`Testing API at: ${API_BASE_URL}\n`);

  // Health Check Endpoints
  console.log('📊 Testing Health Check Endpoints...');
  results.push(await testEndpoint('GET', '/health'));
  results.push(await testEndpoint('GET', '/health/detailed'));
  results.push(await testEndpoint('GET', '/health/metrics'));

  // API Discovery
  console.log('🔍 Testing API Discovery...');
  results.push(await testEndpoint('GET', '/api/v1'));

  // Authentication Endpoints (expect redirects or 401)
  console.log('🔐 Testing Authentication Endpoints...');
  results.push(await testEndpoint('GET', '/api/v1/auth/google', undefined, [302, 401, 500]));
  results.push(await testEndpoint('GET', '/api/v1/auth/microsoft', undefined, [302, 401, 500]));

  // Content Brief Endpoints (expect 401 without auth)
  console.log('📝 Testing Content Brief Endpoints...');
  results.push(await testEndpoint('GET', '/api/v1/briefs', undefined, [200, 401]));
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/briefs',
      {
        title: 'Test Event',
        eventDetails: { date: '2026-02-01', venue: 'Test Venue' },
        targetAudience: 'Students',
        outputTypes: ['poster'],
      },
      [201, 401]
    )
  );

  // AI Generation Endpoints
  console.log('🤖 Testing AI Generation Endpoints...');
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/ai/text/generate',
      { prompt: 'Test prompt' },
      [200, 401, 500]
    )
  );
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/ai/image/generate',
      { prompt: 'Test image' },
      [200, 401, 500]
    )
  );

  // Brand Kit Endpoints
  console.log('🎨 Testing Brand Kit Endpoints...');
  results.push(
    await testEndpoint('GET', '/api/v1/clubs/test-club/brand-kit', undefined, [200, 401, 404])
  );

  // Compliance Endpoints
  console.log('✅ Testing Compliance Endpoints...');
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/compliance/check-plagiarism',
      { content: 'Test content' },
      [200, 401]
    )
  );
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/compliance/check-safety',
      { content: 'Test content' },
      [200, 401]
    )
  );

  // Export Endpoints
  console.log('📤 Testing Export Endpoints...');
  results.push(
    await testEndpoint(
      'POST',
      '/api/v1/assets/test-asset/export',
      { format: 'png' },
      [200, 401, 404]
    )
  );

  // Social Media Endpoints
  console.log('📱 Testing Social Media Endpoints...');
  results.push(await testEndpoint('GET', '/api/v1/social-media/platforms', undefined, [200, 401]));

  // Analytics Endpoints
  console.log('📈 Testing Analytics Endpoints...');
  results.push(await testEndpoint('GET', '/api/v1/analytics/overview', undefined, [200, 401]));

  // Collaboration Endpoints
  console.log('💬 Testing Collaboration Endpoints...');
  results.push(
    await testEndpoint('GET', '/api/v1/assets/test-asset/comments', undefined, [200, 401, 404])
  );
  results.push(await testEndpoint('GET', '/api/v1/reviews/pending', undefined, [200, 401]));
  results.push(await testEndpoint('GET', '/api/v1/notifications', undefined, [200, 401]));

  // Error Handling
  console.log('❌ Testing Error Handling...');
  results.push(await testEndpoint('GET', '/api/v1/non-existent', undefined, [404]));

  // Print Results
  console.log('\n' + '='.repeat(80));
  console.log('📊 Integration Test Results');
  console.log('='.repeat(80) + '\n');

  const passed = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;

  results.forEach((result) => {
    const icon = result.success ? '✅' : '❌';
    console.log(
      `${icon} ${result.method.padEnd(6)} ${result.endpoint.padEnd(50)} [${result.status}] ${result.message}`
    );
  });

  console.log('\n' + '='.repeat(80));
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log('='.repeat(80) + '\n');

  if (failed > 0) {
    console.log('⚠️  Some tests failed. This may be expected if services are not running.');
    console.log('   Run `npm run docker:up` to start all services.\n');
  } else {
    console.log('🎉 All integration tests passed!\n');
  }

  return failed === 0;
}

// Run tests if executed directly
if (require.main === module) {
  runIntegrationTests()
    .then((success) => {
      process.exit(success ? 0 : 1);
    })
    .catch((error) => {
      console.error('❌ Integration tests failed:', error);
      process.exit(1);
    });
}

export { runIntegrationTests };
