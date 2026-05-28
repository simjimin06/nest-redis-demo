import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { DemoModule } from './demo/demo.module';

@Module({
  imports: [PrismaModule, DemoModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
