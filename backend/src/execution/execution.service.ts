import { Injectable } from '@nestjs/common';
import { SandboxPoolService } from '../sandbox/sandbox-pool.service';

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  executionTime: number;
}

@Injectable()
export class ExecutionService {
  constructor(private readonly sandboxPool: SandboxPoolService) {}

  /**
   * Thin wrapper around the sandbox pool executor.
   * All security enforcement happens in SandboxPoolService.
   */
  async run(code: string): Promise<ExecutionResult> {
    return this.sandboxPool.execute(code);
  }

  getPoolStatus() {
    return this.sandboxPool.getPoolStatus();
  }
}
