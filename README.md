# Pulse

Pulse is an internal feedback platform for collecting, organizing, and prioritizing ideas and bug reports across multiple products or platforms. Team members can submit feedback, vote on suggestions, and track the status of items from submission through completion.

## Features

**Feedback Management**
- Submit bug reports, feature requests, and improvement suggestions
- Attach screenshots to feedback submissions
- Track feedback status (New, Under Review, Planned, In Progress, Fixed, Shipped, Completed, Declined)
- Comment on feedback items with support for official responses

**Voting System**
- Upvote and downvote feedback to surface high-priority items
- Vote scores help teams prioritize what to work on next

**Platform Organization**
- Organize feedback by platform or product
- Each platform has its own dedicated feedback board

**AI-Powered Features**
- Automatic categorization of feedback type (Bug, Feature, Improvement, Other)
- Duplicate detection to prevent redundant submissions
- Clarifying question generation to improve feedback quality

**Administration**
- Admin dashboard for managing platforms and feedback
- Update feedback status and merge duplicate items
- Role-based access control (User and Admin roles)

**Authentication**
- Okta OIDC integration for single sign-on
- JWT-based sessions with automatic token refresh

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js v5 with Okta OIDC provider
- **Styling**: Tailwind CSS 4
- **UI Components**: Radix UI primitives with custom styling
- **Animations**: Framer Motion
- **AI/LLM**: OpenAI API for categorization and duplicate detection
- **Validation**: Zod

## Prerequisites

- Node.js 20 or later
- PostgreSQL database
- Okta tenant (or another OIDC provider with configuration changes)
- OpenAI API key (for AI features)

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/your-org/pulse.git
cd pulse
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file and fill in your values:

```bash
cp env.example .env
```

Required environment variables:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Application URL (http://localhost:3000 for development) |
| `NEXTAUTH_SECRET` | Random secret for session encryption. Generate with `openssl rand -base64 32` |
| `NEXT_PUBLIC_CLIENT_ID` | Okta OAuth client ID |
| `CLIENT_SECRET` | Okta OAuth client secret |
| `WELL_KNOWN_URL` | Okta OpenID Connect discovery URL |
| `OPENAI_API_KEY` | OpenAI API key for AI features |
| `GITHUB_APP_ID` | GitHub App ID for issue creation |
| `GITHUB_APP_INSTALLATION_ID` | GitHub App installation ID |
| `GITHUB_APP_PRIVATE_KEY` | GitHub App private key (PEM) |
| `GITHUB_TOKEN` | GitHub personal access token (fallback) |

### 4. Set up the database

Generate the Prisma client and run migrations:

```bash
npm run prisma:generate
npm run prisma:migrate
```

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run database migrations |
| `npm run prisma:studio` | Open Prisma Studio for database management |

## Project Structure

```
pulse/
├── app/                    # Next.js App Router pages and API routes
│   ├── (auth)/            # Authentication pages
│   ├── actions/           # Server actions for voting and comments
│   ├── admin/             # Admin dashboard and management pages
│   ├── api/               # API routes (auth, LLM endpoints, screenshots)
│   ├── feedback/          # Feedback detail and edit pages
│   ├── login/             # Login page
│   ├── logout/            # Logout page
│   └── platforms/         # Platform listing and feedback submission
├── components/            # Reusable React components
│   ├── feedback/          # Feedback-specific components
│   └── ui/                # Base UI components (buttons, cards, etc.)
├── lib/                   # Shared utilities and configuration
│   ├── api/               # API client utilities
│   └── llm/               # OpenAI integration for AI features
├── prisma/                # Database schema and migrations
├── public/                # Static assets
└── types/                 # TypeScript type definitions
```

## Database Schema

The main entities in the database:

- **User**: Team members who can submit and vote on feedback
- **Platform**: Products or systems that receive feedback
- **Feedback**: Individual bug reports, feature requests, or suggestions
- **Vote**: User votes on feedback items
- **Comment**: Discussion threads on feedback
- **Screenshot**: Image attachments for feedback

## Docker

When building Docker images on macOS, include the platform flag to target the correct architecture:

```bash
docker build --platform=linux/amd64 -t pulse .
```

## License

Internal use only.
