# Quick Start Guide

## Launch in 3 Steps

### Option 1: Docker Compose (Recommended)

```bash
cd app
npm install

cd ..
docker-compose up -d

curl http://localhost:3000/api/health
```

### Option 2: Local Development

```bash
docker run -d -p 6379:6379 redis:7-alpine

cd app
npm install

npm run dev
```

---

## Verification

### 1. Health Check

```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2025-01-26T..."
  }
}
```

### 2. Send Test Email

```bash
curl -X POST http://localhost:3000/api/jobs/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "email",
      "to": "test@example.com",
      "subject": "Test Email",
      "body": "Hello from BullMQ!"
    }
  }'
```

Expected response:
```json
{
  "success": true,
  "data": {
    "jobId": "1",
    "message": "Job scheduled successfully"
  }
}
```

### 3. Check Job Report

```bash
curl http://localhost:3000/api/jobs/1/report
```

### 4. Get Statistics

```bash
curl http://localhost:3000/api/jobs/stats
```

---

## Usage Examples

### Send Email After 10 Seconds

```bash
curl -X POST http://localhost:3000/api/jobs/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "email",
      "to": "delayed@example.com",
      "subject": "Delayed Email",
      "body": "This email is delayed by 10 seconds"
    },
    "options": {
      "delay": 10000
    }
  }'
```

### Send SMS

```bash
curl -X POST http://localhost:3000/api/jobs/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "sms",
      "to": "+79991234567",
      "message": "Your code: 123456"
    }
  }'
```

### Send Push Notification

```bash
curl -X POST http://localhost:3000/api/jobs/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "push",
      "deviceTokens": ["token1", "token2"],
      "title": "New Message",
      "body": "You have a new message"
    }
  }'
```

### Update Job Before Execution

```bash
RESPONSE=$(curl -s -X POST http://localhost:3000/api/jobs/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "email",
      "to": "test@example.com",
      "subject": "Original Subject",
      "body": "Original Body"
    },
    "options": {
      "delay": 60000
    }
  }')

JOB_ID=$(echo $RESPONSE | jq -r '.data.jobId')

curl -X PATCH http://localhost:3000/api/jobs/$JOB_ID \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Updated Subject",
    "body": "Updated Body"
  }'
```

---

## Queue Management

### Pause All Queues

```bash
curl -X POST http://localhost:3000/api/jobs/pause
```

### Resume All Queues

```bash
curl -X POST http://localhost:3000/api/jobs/resume
```

---

## Monitoring

### View Logs (Docker)

```bash
docker-compose logs -f app
```

### Connect to Redis CLI

```bash
docker-compose exec redis redis-cli

127.0.0.1:6379> KEYS "bull:*"
127.0.0.1:6379> LRANGE "bull:jobs:email:wait" 0 -1
```

### Log Files

```
app/logs/combined.log  - All logs
app/logs/error.log     - Errors only
```

---

## Shutdown

### Docker

```bash
docker-compose down
```

### Local

```
Ctrl+C in terminal where npm run dev is running
```

---

## Troubleshooting

### Issue: "Cannot connect to Redis"

**Solution**:
```bash
docker ps | grep redis

docker-compose up -d redis
```

### Issue: "Port 3000 is already in use"

**Solution**:
Change port in `.env`:
```env
APP_PORT=3001
```

### Issue: TypeScript Build Errors

**Solution**:
```bash
cd app
rm -rf node_modules package-lock.json
npm install
npm run build
```

---

## Next Steps

1. Read [README.md](README.md) for full documentation
2. Study [BULLMQ_GUIDE.md](BULLMQ_GUIDE.md) for BullMQ concepts
3. Open [app/examples.http](app/examples.http) in VSCode with REST Client extension
4. Try adding your own processor

---

## Useful Commands

```bash
tree -L 3

node --version

npm --version

cd app && npm install

npm run build

npm start

npm run lint
```

---

## API Endpoints - Quick Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/jobs/schedule` | Schedule a job |
| GET | `/api/jobs/:id/report` | Get job report |
| PATCH | `/api/jobs/:id` | Update job |
| DELETE | `/api/jobs/:id` | Delete job |
| POST | `/api/jobs/pause` | Pause queues |
| POST | `/api/jobs/resume` | Resume queues |
| GET | `/api/jobs/stats` | Get statistics |
| GET | `/api/health` | Health check |

---

Ready! 🚀

You now have a fully functional job scheduling system with BullMQ!
