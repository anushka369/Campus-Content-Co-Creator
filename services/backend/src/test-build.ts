// Simple test to verify basic functionality
import express from 'express';
import User, { UserRole } from './models/User';

const app = express();

// Test basic user creation
async function testUser() {
  try {
    const user = await User.create({
      email: 'test@example.com',
      name: 'Test User',
      role: UserRole.STUDENT_ORGANIZER,
      is_active: true,
    });
    
    console.log('User created:', user.id);
    console.log('User role:', user.role);
    console.log('Has role:', user.hasRole(UserRole.STUDENT_ORGANIZER));
    
    return user;
  } catch (error) {
    console.error('Error creating user:', error);
  }
}

export { testUser };