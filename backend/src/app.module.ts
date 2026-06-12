import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ExecutionModule } from './execution/execution.module';

@Module({
  imports: [
    // Rate limiter: 10 requests per 60 seconds per IP
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds in milliseconds
        limit: 10,
      },
    ]),
    ExecutionModule,
  ],
})
export class AppModule {}
