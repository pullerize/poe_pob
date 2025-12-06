# Path of Building 2 Web

Web-based build planner for Path of Exile 2, ported from the desktop [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) application.

## Features

- Interactive passive skill tree
- Full DPS and defence calculations
- Item and skill management
- Import/export PoB share codes
- Save builds with user accounts

## Tech Stack

- **Frontend**: React + TypeScript + Vite + TailwindCSS
- **Backend**: Node.js + Express + Prisma
- **Database**: PostgreSQL + Redis
- **Core**: TypeScript calculation engine (ported from Lua)

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm 8+
- Docker (for database)

### Installation

```bash
# Clone repository
git clone https://github.com/your-repo/pob-web.git
cd pob-web

# Install dependencies
pnpm install

# Start databases
docker-compose up -d

# Setup database
cp packages/server/.env.example packages/server/.env
pnpm db:push

# Start development
pnpm dev
```

### Development

```bash
# Run all services (client, server, core watch)
pnpm dev

# Run individual services
pnpm dev:client    # Frontend on http://localhost:3000
pnpm dev:server    # Backend on http://localhost:4000

# Build
pnpm build

# Type checking
pnpm typecheck

# Linting
pnpm lint
```

### Database Management

```bash
# Generate Prisma client
pnpm db:generate

# Run migrations
pnpm db:migrate

# Push schema (development)
pnpm db:push

# Open Prisma Studio
pnpm --filter @pob-web/server db:studio
```

## Project Structure

```
pob-web/
├── packages/
│   ├── core/           # Calculation engine (TypeScript)
│   │   ├── src/
│   │   │   ├── mod/    # ModDB, ModList, ModStore
│   │   │   ├── tree/   # PassiveTree, PassiveSpec
│   │   │   ├── calc/   # Calculation pipeline
│   │   │   ├── item/   # Item parsing
│   │   │   └── data/   # Game data (JSON)
│   │   └── package.json
│   │
│   ├── client/         # React frontend
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   ├── stores/
│   │   │   └── hooks/
│   │   └── package.json
│   │
│   └── server/         # Express backend
│       ├── src/
│       │   ├── routes/
│       │   ├── services/
│       │   └── auth/
│       ├── prisma/
│       └── package.json
│
├── docker-compose.yml
└── package.json
```

## API Endpoints

### Authentication
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout
- `POST /api/auth/dev-login` - Development login (dev only)

### Builds
- `GET /api/builds` - Get user's builds
- `POST /api/builds` - Create build
- `GET /api/builds/:id` - Get build
- `PUT /api/builds/:id` - Update build
- `DELETE /api/builds/:id` - Delete build

### Share
- `GET /api/share/:code` - Get shared build
- `POST /api/share/import/pob` - Import PoB share code
- `GET /api/share/export/pob/:id` - Export as PoB share code

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) - Original application
- [Grinding Gear Games](https://www.pathofexile.com/) - Path of Exile 2
