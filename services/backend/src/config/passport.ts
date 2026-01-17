import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User, { UserRole } from '../models/User';

// OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID || '';
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET || '';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3001';

// Serialize user for session
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: `${BASE_URL}/api/v1/auth/google/callback`,
        scope: ['profile', 'email'],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          // Check if user already exists with this Google ID
          let user = await User.findOne({
            where: { google_id: profile.id },
          });

          if (user) {
            // Update last login and return existing user
            await user.updateLastLogin();
            return done(null, user);
          }

          // Check if user exists with same email
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error('No email provided by Google'), false);
          }

          user = await User.findOne({
            where: { email },
          });

          if (user) {
            // Link Google account to existing user
            await user.update({
              google_id: profile.id,
              avatar_url: profile.photos?.[0]?.value || user.avatar_url,
            });
            await user.updateLastLogin();
            return done(null, user);
          }

          // Create new user
          user = await User.create({
            email,
            name: profile.displayName || `${profile.name?.givenName} ${profile.name?.familyName}`.trim(),
            google_id: profile.id,
            avatar_url: profile.photos?.[0]?.value,
            role: UserRole.STUDENT_ORGANIZER, // Default role
            is_active: true,
            last_login: new Date(),
          });

          return done(null, user);
        } catch (error) {
          console.error('Google OAuth error:', error);
          return done(error, false);
        }
      }
    )
  );
}

// Microsoft OAuth Strategy
if (MICROSOFT_CLIENT_ID && MICROSOFT_CLIENT_SECRET) {
  const MicrosoftStrategy = require('passport-microsoft').Strategy;
  
  passport.use(
    new MicrosoftStrategy(
      {
        clientID: MICROSOFT_CLIENT_ID,
        clientSecret: MICROSOFT_CLIENT_SECRET,
        callbackURL: `${BASE_URL}/api/v1/auth/microsoft/callback`,
        scope: ['user.read'],
      },
      async (accessToken: any, refreshToken: any, profile: any, done: any) => {
        try {
          // Check if user already exists with this Microsoft ID
          let user = await User.findOne({
            where: { microsoft_id: profile.id },
          });

          if (user) {
            // Update last login and return existing user
            await user.updateLastLogin();
            return done(null, user);
          }

          // Check if user exists with same email
          const email = profile.emails?.[0]?.value || profile._json?.mail || profile._json?.userPrincipalName;
          if (!email) {
            return done(new Error('No email provided by Microsoft'), false);
          }

          user = await User.findOne({
            where: { email },
          });

          if (user) {
            // Link Microsoft account to existing user
            await user.update({
              microsoft_id: profile.id,
              avatar_url: profile.photos?.[0]?.value || user.avatar_url,
            });
            await user.updateLastLogin();
            return done(null, user);
          }

          // Create new user
          user = await User.create({
            email,
            name: profile.displayName || `${profile.name?.givenName} ${profile.name?.familyName}`.trim(),
            microsoft_id: profile.id,
            avatar_url: profile.photos?.[0]?.value,
            role: UserRole.STUDENT_ORGANIZER, // Default role
            is_active: true,
            last_login: new Date(),
          });

          return done(null, user);
        } catch (error) {
          console.error('Microsoft OAuth error:', error);
          return done(error, false);
        }
      }
    )
  );
}

export default passport;