# Pulse

Pulse is an internal feedback platform for collecting, organizing, and prioritizing ideas and bug reports across multiple products or platforms. Team members can submit feedback, vote on suggestions, and track the status of items from submission through completion.

## Features

**Feedback Management**
- Submit bug reports, feature requests, improvements, and success stories
- Attach screenshots to feedback submissions
- Track feedback status (New, Under Review, Planned, In Progress, Fixed, Shipped, Completed, Declined)
- Comment on feedback items with support for official responses
- Watch items to get notified on updates

**Voting System**
- Vote on feedback to surface high-priority items
- Vote counts help teams prioritize what to work on next

**Platform Organization**
- Organize feedback by platform or product
- Each platform has its own dedicated feedback board
- Service status banners, FAQs, and user guide links per platform

**Notifications**
- In-app notifications for comments, status changes, and other activity
- Unread counts and recent notification history

**Administration**
- Admin dashboard for managing platforms and feedback
- Update feedback status and merge duplicate items
- Manage platform FAQs, service status, and GitHub repo links
- Role-based access control (User and Admin roles)

**GitHub Integration**
- Attach one or more repos to a platform
- Pull release notes into the platform page
- Create GitHub issues for planned feedback (when configured)

**Gamification**
- Points, badges, and a leaderboard for participation

**AI-Powered Features**
- Automatic categorization of feedback type (Bug, Feature, Improvement, Other)
- Duplicate detection to prevent redundant submissions
- Clarifying question generation to improve feedback quality

**Authentication**
- Okta OIDC integration for single sign-on
- JWT-based sessions with automatic token refresh

## MCP Integration

Pulse exposes a [Model Context Protocol](https://modelcontextprotocol.io) server so AI assistants (Claude Desktop, Cursor, Claude Code) can search feedback, vote, comment, file new items, and watch threads on your behalf.

Authentication is by personal access token, scoped (`feedback:read`, `feedback:write`, `feedback:admin`), short-lived (30-day default, 90-day max), and individually revocable. Every call writes one audit row with truncated IP, no payload bodies, no PII. Per-token rate limits (60/min sustained, 120/min burst) and a per-user ceiling (200/min) keep things polite.

- Mint and manage tokens at **`/settings/integrations`**.
- Full setup guide, tool catalog, and FAQ: [`docs/MCP.md`](docs/MCP.md).
- Admin audit viewer at **`/admin/mcp-audit`** with filters, charts, and CSV export.

## Tech Stack

- **Framework**: Next.js 16.1 with App Router
- **UI**: React 19, Radix UI primitives
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js v5 with Okta OIDC provider
- **Styling**: Tailwind CSS 4
- **Animations**: Framer Motion
- **AI/LLM**: OpenAI API for categorization and duplicate detection
- **State**: Redux Toolkit
- **Validation**: Zod

## Prerequisites

- Node.js 20 or later
- PostgreSQL database
- Okta tenant (or another OIDC provider with configuration changes)
- OpenAI API key (required for AI features)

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

Optional environment variables:

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | OpenAI API key for AI features |
| `NEXT_PUBLIC_AUTH_URL` | Okta base URL (used in client links) |
| `NEXT_PUBLIC_REDIRECT_URL` | Redirect URL for login helpers |
| `NEXT_PUBLIC_JWT_SECRET` | JWT secret for downstream APIs |
| `NEXT_PUBLIC_API_URL` | External API base URL |
| `NEXT_PUBLIC_SESSION_URL` | URL for session fetches |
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
│   ├── leaderboard/       # Gamification leaderboard
│   ├── login/             # Login page
│   ├── logout/            # Logout page
│   └── platforms/         # Platform listing and feedback submission
├── components/            # Reusable React components
│   ├── feedback/          # Feedback-specific components
│   ├── notifications/     # Notification UI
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
- **PlatformFaq**: FAQs displayed on platform pages
- **Feedback**: Individual bug reports, feature requests, or suggestions
- **Vote**: User votes on feedback items
- **Comment**: Discussion threads on feedback
- **Screenshot**: Image attachments for feedback
- **FeedbackWatcher**: Users subscribed to feedback updates
- **Notification**: Activity notifications for users
- **PlatformGithubRepo**: GitHub repos linked to platforms
- **FeedbackGithubIssue**: Issues created from feedback items
- **ReleaseRead**: Release notes read tracking
- **UserStats / UserBadge**: Gamification points and badges

## Docker

When building Docker images on macOS, include the platform flag to target the correct architecture:

```bash
docker build --platform=linux/amd64 -t pulse .
```

## License

Internal use only.
