import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class DemoService implements OnModuleInit, OnModuleDestroy {
  private redis: RedisClientType;

  constructor(private readonly prisma: PrismaService) {
    this.redis = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    });

    this.redis.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });
  }

  async onModuleInit() {
    await this.redis.connect();
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  private now() {
    return performance.now();
  }

  private elapsedMs(start: number) {
    return `${(performance.now() - start).toFixed(2)} ms`;
  }

  async seed() {
    const start = this.now();

    const existing = await this.prisma.post.count();

    if (existing >= 300000) {
      return {
        message: 'Seed skipped. Already has enough data.',
        currentCount: existing,
        elapsedTime: this.elapsedMs(start),
      };
    }

    await this.prisma.$executeRaw`
      INSERT INTO "Post" ("title", "content", "category", "createdAt")
      SELECT
        'title ' || i,
        'content ' || i,
        CASE
          WHEN i % 5 = 0 THEN 'notice'
          WHEN i % 5 = 1 THEN 'free'
          WHEN i % 5 = 2 THEN 'question'
          WHEN i % 5 = 3 THEN 'review'
          ELSE 'etc'
        END,
        NOW() - (i || ' seconds')::interval
      FROM generate_series(1, 300000) AS i;
    `;

    const count = await this.prisma.post.count();

    return {
      message: 'Seed completed',
      count,
      elapsedTime: this.elapsedMs(start),
    };
  }

  async reset() {
    const start = this.now();

    await this.prisma.$executeRaw`
      DROP INDEX IF EXISTS idx_posts_category_created_at;
    `;

    await this.redis.flushDb();

    return {
      message: 'Demo reset completed',
      index: 'dropped',
      cache: 'cleared',
      elapsedTime: this.elapsedMs(start),
    };
  }

  async searchDb(category = 'notice') {
    const start = this.now();

    const posts = await this.prisma.$queryRaw<
      Array<{
        id: number;
        title: string;
        content: string;
        category: string;
        createdAt: Date;
      }>
    >`
      SELECT id, title, content, category, "createdAt"
      FROM "Post"
      WHERE category = ${category}
      ORDER BY "createdAt" DESC
      LIMIT 20;
    `;

    return {
      level: 'Database search',
      source: 'PostgreSQL',
      cacheHit: false,
      category,
      count: posts.length,
      elapsedTime: this.elapsedMs(start),
      sample: posts.slice(0, 3),
    };
  }

  async createIndex() {
    const start = this.now();

    await this.prisma.$executeRaw`
      CREATE INDEX IF NOT EXISTS idx_posts_category_created_at
      ON "Post" (category, "createdAt" DESC);
    `;

    return {
      message: 'Index created',
      index: 'idx_posts_category_created_at',
      elapsedTime: this.elapsedMs(start),
    };
  }

  async searchCache(category = 'notice') {
    const start = this.now();

    const cacheKey = `posts:category:${category}:limit:20`;

    const cached = await this.redis.get(cacheKey);

    if (cached) {
      const posts = JSON.parse(cached);

      return {
        level: 'Redis cache search',
        source: 'Redis',
        cacheHit: true,
        category,
        count: posts.length,
        elapsedTime: this.elapsedMs(start),
        sample: posts.slice(0, 3),
      };
    }

    const posts = await this.prisma.$queryRaw<
      Array<{
        id: number;
        title: string;
        content: string;
        category: string;
        createdAt: Date;
      }>
    >`
      SELECT id, title, content, category, "createdAt"
      FROM "Post"
      WHERE category = ${category}
      ORDER BY "createdAt" DESC
      LIMIT 20;
    `;

    await this.redis.set(cacheKey, JSON.stringify(posts), {
      EX: 60,
    });

    return {
      level: 'Redis cache search',
      source: 'PostgreSQL -> Redis saved',
      cacheHit: false,
      category,
      count: posts.length,
      elapsedTime: this.elapsedMs(start),
      sample: posts.slice(0, 3),
    };
  }

  async clearCache() {
    const start = this.now();

    await this.redis.flushDb();

    return {
      message: 'Redis cache cleared',
      elapsedTime: this.elapsedMs(start),
    };
  }
}