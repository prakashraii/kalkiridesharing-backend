import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { LoginDto } from './dto/login.dto';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async login(dto: LoginDto, res: Response) {
    const admin = await this.prisma.admin.findUnique({ where: { email: dto.email } });
    if (!admin || !(await bcrypt.compare(dto.password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const tokens = await this.issueTokens(admin.id, admin.email, res);
    return {
      admin: { id: admin.id, email: admin.email, name: admin.name },
      accessToken: tokens.accessToken,
    };
  }

  async me(adminId: string) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
      select: { id: true, email: true, name: true },
    });
    if (!admin) throw new UnauthorizedException();
    return admin;
  }

  async refresh(refreshToken: string | undefined, res: Response) {
    if (!refreshToken) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; jti: string }>(
        refreshToken,
        { secret: this.config.get('JWT_REFRESH_SECRET') },
      );
      const denied = await this.redis.client.get(`denylist:${payload.jti}`).catch(() => null);
      if (denied) throw new UnauthorizedException();
      return this.issueTokens(payload.sub, payload.email, res);
    } catch {
      throw new UnauthorizedException();
    }
  }

  async logout(refreshToken: string | undefined, res: Response) {
    if (refreshToken) {
      try {
        const payload = await this.jwt.verifyAsync<{ jti: string }>(refreshToken, {
          secret: this.config.get('JWT_REFRESH_SECRET'),
        });
        await this.redis.client.set(`denylist:${payload.jti}`, '1', 'EX', 60 * 60 * 24 * 8);
      } catch {
        /* ignore */
      }
    }
    this.clearCookies(res);
    return { success: true };
  }

  private async issueTokens(sub: string, email: string, res: Response) {
    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub, email },
      {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES', '15m'),
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub, email, jti },
      {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES', '7d'),
      },
    );
    const secure = false;
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken, refreshToken };
  }

  private clearCookies(res: Response) {
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
  }
}
