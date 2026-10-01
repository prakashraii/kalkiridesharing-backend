import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { OnModuleInit } from '@nestjs/common';

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173', credentials: true },
})
export class RealtimeGateway implements OnModuleInit {
  @WebSocketServer()
  server: Server;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    setInterval(() => {
      void this.broadcast();
    }, 15000);
  }

  private async broadcast() {
    if (!this.server) return;
    const [mapPoints, alerts] = await Promise.all([
      this.prisma.driverLocation.findMany({
        include: { driver: { select: { id: true, name: true, publicId: true } } },
      }),
      this.prisma.alert.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    this.server.emit('map.updated', mapPoints);
    this.server.emit('alert.created', alerts[0] ?? null);
  }
}
