# Campus Content Co-Creator

An AI-powered web platform designed for college clubs and campus teams to generate, edit, collaborate on, and publish event-related content. The system enables non-designers to input simple briefs and receive complete, editable creative packs including posters, social posts, reels, and email copy with built-in collaboration, compliance checks, and analytics capabilities.

## 🏗️ Architecture

This project follows a microservices architecture with the following components:

- **Frontend**: React/Next.js application with canvas-based editor
- **Backend**: Node.js/Express API with authentication and content management
- **Vector Database**: FAISS-based similarity search for plagiarism detection
- **PostgreSQL**: Primary database for structured data
- **MinIO**: S3-compatible object storage for media assets
- **Redis**: Caching and session management

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm 9+
- Docker and Docker Compose
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd campus-content-co-creator
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   cp services/backend/.env.example services/backend/.env
   cp services/frontend/.env.example services/frontend/.env.local
   ```
   
   Edit the `.env` files with your actual configuration values.

3. **Install dependencies**
   ```bash
   npm install
   cd services/frontend && npm install
   cd ../backend && npm install
   cd ../..
   ```

4. **Start the development environment**
   ```bash
   # Start all services with Docker
   npm run docker:up
   
   # Or start services individually
   npm run dev
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001
   - MinIO Console: http://localhost:9001
   - Vector DB: http://localhost:8000

## 📁 Project Structure

```
campus-content-co-creator/
├── services/
│   ├── frontend/          # Next.js React application
│   ├── backend/           # Node.js Express API
│   └── vector-db/         # FAISS vector database service
├── database/
│   └── init/              # Database initialization scripts
├── docker-compose.yml     # Docker services configuration
├── package.json           # Root package.json for monorepo
└── README.md
```

## 🛠️ Development

### Running Services

```bash
# Start all services
npm run dev

# Start individual services
npm run dev:frontend
npm run dev:backend

# Build all services
npm run build

# Run tests
npm run test
```

### Docker Commands

```bash
# Start all services
npm run docker:up

# Stop all services
npm run docker:down

# Rebuild services
npm run docker:build

# View logs
docker-compose logs -f [service-name]
```

### Database Management

```bash
# Run migrations
cd services/backend && npm run migrate

# Seed database
cd services/backend && npm run seed
```

## 🔧 Configuration

### Environment Variables

Key environment variables to configure:

- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `MINIO_*`: MinIO S3-compatible storage settings
- `JWT_SECRET`: JWT token signing secret
- `GOOGLE_CLIENT_ID/SECRET`: Google OAuth credentials
- `MICROSOFT_CLIENT_ID/SECRET`: Microsoft OAuth credentials
- `OPENAI_API_KEY`: OpenAI API key for AI generation

### OAuth Setup

1. **Google OAuth**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing
   - Enable Google+ API
   - Create OAuth 2.0 credentials
   - Add authorized redirect URI: `http://localhost:3001/auth/google/callback`

2. **Microsoft OAuth**:
   - Go to [Azure Portal](https://portal.azure.com/)
   - Register a new application
   - Add redirect URI: `http://localhost:3001/auth/microsoft/callback`

## 🧪 Testing

The project uses a dual testing approach:

- **Unit Tests**: Jest for specific examples and edge cases
- **Property-Based Tests**: fast-check for universal properties

```bash
# Run all tests
npm run test

# Run frontend tests
npm run test:frontend

# Run backend tests
npm run test:backend

# Run tests in watch mode
cd services/frontend && npm run test:watch
cd services/backend && npm run test:watch
```

## 📊 Monitoring and Health Checks

Health check endpoints:

- Backend: `GET /health`
- Vector DB: `GET /health`

## 🔒 Security

- JWT-based authentication
- OAuth 2.0 integration (Google, Microsoft)
- Role-based access control (RBAC)
- Input validation and sanitization
- CORS protection
- Helmet.js security headers

## 🚢 Deployment

The application is containerized and ready for deployment:

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy to production
docker-compose -f docker-compose.prod.yml up -d
```

## 📝 API Documentation

Once the backend is running, API documentation is available at:
- Base API info: `GET /api/v1`
- Health check: `GET /health`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Check the documentation in `/docs`
- Review the issue tracker
- Contact the development team

## 🔄 Version History

- **v1.0.0**: Initial release with core functionality
  - AI-powered content generation
  - Canvas-based editor
  - Collaboration workflows
  - Compliance checking
  - Analytics dashboard