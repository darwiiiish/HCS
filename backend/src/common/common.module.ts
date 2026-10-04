import { Global, Module } from '@nestjs/common';
import { ClubClock } from './club-clock';

@Global()
@Module({
  providers: [ClubClock],
  exports: [ClubClock],
})
export class CommonModule {}
