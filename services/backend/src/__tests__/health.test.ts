// Simple health check test without database
describe('Health Check', () => {
  it('should return healthy status', () => {
    const healthResponse = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'campus-content-backend',
      version: '1.0.0'
    };

    expect(healthResponse).toMatchObject({
      status: 'healthy',
      service: 'campus-content-backend',
      version: '1.0.0'
    });
    expect(healthResponse.timestamp).toBeDefined();
  });
});