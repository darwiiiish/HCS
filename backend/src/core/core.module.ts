import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfig } from './app-config';
import { ClubClock } from './club-clock';
import { JobLock } from './job-lock';
import { PrismaService } from './prisma.service';

/**
 * The plumbing every feature uses: the environment (AppConfig), the
 * database (PrismaService), the club's calendar (ClubClock) and keeping
 * scheduled jobs to one copy of the API (JobLock). Global, so
 * features inject these without importing anything. core/ depends on no
 * feature module.
 */
@Global()
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  providers: [AppConfig, PrismaService, ClubClock, JobLock],
  exports: [AppConfig, PrismaService, ClubClock, JobLock],
})
export class CoreModule {}
