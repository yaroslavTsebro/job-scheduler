# NotifyHub

Multi-channel notification platform with support for Email, SMS, and Push notifications. Built on NestJS, BullMQ, HashiCorp Vault, and PostgreSQL.

## Features

- **Multi-channel messaging**: Email, SMS, Push notifications
- **Job queues**: BullMQ with Redis for reliable message processing
- **Secret management**: HashiCorp Vault for secure credential storage
- **Microservice architecture**: Separate services for notifications and analytics
- **Authorization**: CASL for access control
- **Flows**: Campaign creation with parallel message delivery
- **Rate limiting**: Message processing speed control
- **Sandboxed processing**: Isolated job execution

## Architecture

### Services

**Main App** (`:3000`)
- REST API for job and campaign management
- BullMQ Job Processors (Email, SMS, Push)
- Flow Producer for campaign creation
- Vault integration for configuration
- Prisma ORM for PostgreSQL

**Notification Service** (`:3001`)
- Microservice for notification processing
- AppRole authentication with Vault
- Automatic token renewal

**HashiCorp Vault** (`:8201`)
- Secret storage (database, email, sms, push credentials)
- UserPass and AppRole authentication
- Automatic initialization and unsealing
- Access policies for different roles

**PostgreSQL** (`:5432`)
- Main application database
- Prisma for migrations and ORM

**Redis** (`:6379`)
- BullMQ queue backend
- Job state storage

## Quick Start

### Requirements

- Docker and Docker Compose
- Node.js 20+ (for local development)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd pdp
```

2. Create `.env` file in `app` directory:
```env
NODE_ENV=development
VAULT_ENABLED=true
DATABASE_URL=postgresql://pdp_user:pdp_password@postgres:5432/pdp_db
```

3. Start all services:
```bash
docker-compose up -d
```

4. Check status:
```bash
docker-compose ps
```

All services will be available at:
- Main App: http://localhost:3000
- Notification Service: http://localhost:3001
- Vault UI: http://localhost:8201

### Vault Credentials

After initialization, Vault creates the following users:

| Username | Password | Role |
|----------|----------|------|
| admin | admin_password | Full access |
| manager | manager_password | Campaign management |
| user | user_password | Job creation |

Root token and AppRole credentials are saved in `/vault/file/`.

## Tech Stack

- **Backend**: NestJS, TypeScript
- **Queue**: BullMQ, Redis
- **Database**: PostgreSQL, Prisma ORM
- **Secrets**: HashiCorp Vault
- **Authorization**: CASL
- **Validation**: class-validator, class-transformer
- **Containerization**: Docker, Docker Compose