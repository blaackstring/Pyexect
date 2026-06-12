import { Module } from '@nestjs/common';
import { SandboxPoolService } from './sandbox-pool.service';

@Module({
  providers: [SandboxPoolService],
  exports: [SandboxPoolService],
})
export class SandboxModule {}
