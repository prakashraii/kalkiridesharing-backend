import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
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

  async updateProfile(adminId: string, dto: UpdateProfileDto, res: Response) {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) throw new UnauthorizedException();

    const name = dto.name.trim();
    const email = dto.email.trim();
    const emailChanged = email !== admin.email;

    if (emailChanged) {
      const taken = await this.prisma.admin.findUnique({ where: { email } });
      if (taken) throw new ConflictException('Email is already in use');
    }

    try {
      const updated = await this.prisma.admin.update({
        where: { id: adminId },
        data: { name, email },
        select: { id: true, email: true, name: true },
      });
      if (emailChanged) {
        await this.issueTokens(updated.id, updated.email, res);
      }
      return updated;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Email is already in use');
      }
      throw err;
    }
  }

  async changePassword(adminId: string, dto: ChangePasswordDto) {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) throw new UnauthorizedException();

    const matches = await bcrypt.compare(dto.currentPassword, admin.passwordHash);
    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash },
    });
    return { success: true };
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
    const cookieBase = this.cookieOptions();
    res.cookie('access_token', accessToken, {
      ...cookieBase,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refresh_token', refreshToken, {
      ...cookieBase,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken, refreshToken };
  }

  private cookieOptions() {
    const secure =
      this.config.get('COOKIE_SECURE') === 'true' ||
      this.config.get('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure,
      path: '/',
    };
  }

  private clearCookies(res: Response) {
    const cookieBase = this.cookieOptions();
    res.clearCookie('access_token', cookieBase);
    res.clearCookie('refresh_token', cookieBase);
  }
}
