import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminUsersController } from './admin-users.controller';
import { DeletedAccountsScheduler } from './deleted-accounts.scheduler';
import { UsersService } from './users.service';

/** Members and admins, managed from the admin website. */
@Module({
  imports: [AuthModule],
  controllers: [AdminUsersController],
  providers: [UsersService, DeletedAccountsScheduler],
  exports: [UsersService],
})
export class UsersModule {}
