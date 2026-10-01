<<<<<<< HEAD
# kalkiridesharing-backend

# kalkisenadrive-backend
# kalkisenadrive-backend
=======
# Kalki Ride Sharing Backend

NestJS admin API for the Kalki Care dashboard. PostgreSQL + Prisma, Redis for cache/sockets, JWT cookie auth.

Postgres is mapped to **5433** and Redis to **6380** so they do not collide with other local containers.

## Quick start

```bash
cp .env.example .env
docker compose up -d
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev
```

API: `http://localhost:3001/api/v1`  
Swagger: `http://localhost:3001/docs`

Seeded admin: `admin@kalki.local` / `KalkiAdmin@123`
>>>>>>> 0a37b9cdc75ffa8459bfa681c05c96694cf5a7bb
