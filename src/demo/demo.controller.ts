import { Controller, Get, Query } from '@nestjs/common';
import { DemoService } from './demo.service';

@Controller('demo')
export class DemoController {
  constructor(private readonly demoService: DemoService) {}

  @Get('seed')
  seed() {
    return this.demoService.seed();
  }

  @Get('reset')
  reset() {
    return this.demoService.reset();
  }

  @Get('search/db')
  searchDb(@Query('category') category?: string) {
    return this.demoService.searchDb(category || 'notice');
  }

  @Get('index/create')
  createIndex() {
    return this.demoService.createIndex();
  }

  @Get('search/cache')
  searchCache(@Query('category') category?: string) {
    return this.demoService.searchCache(category || 'notice');
  }

  @Get('cache/clear')
  clearCache() {
    return this.demoService.clearCache();
  }
}