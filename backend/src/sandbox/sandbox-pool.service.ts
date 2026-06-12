import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import * as Docker from 'dockerode';
import { Readable } from 'stream';

interface ExecutionResult {
  stdout: string;
  stderr: string;
  executionTime: number;
}

interface PooledContainer {
  container: Docker.Container;
  id: string;
}

@Injectable()
export class SandboxPoolService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SandboxPoolService.name);
  private docker: Docker;
  private pool: PooledContainer[] = [];
  private readonly poolSize: number;
  private readonly sandboxImage: string;
  private readonly maxOutputBytes: number;
  private readonly executionTimeout: number;
  private readonly sandboxRuntime: string | undefined;
  private isShuttingDown = false;

  constructor() {
    this.docker = new Docker({ socketPath: '/var/run/docker.sock' });
    this.poolSize = parseInt(process.env.POOL_SIZE || '5', 10);
    this.sandboxImage = process.env.SANDBOX_IMAGE || 'python-sandbox:latest';
    this.maxOutputBytes = parseInt(process.env.MAX_OUTPUT_BYTES || '51200', 10);
    this.executionTimeout = parseInt(
      process.env.EXECUTION_TIMEOUT_MS || '10000',
      10,
    );
    // SANDBOX_RUNTIME=runsc  → gVisor (production on GKE)
    // SANDBOX_RUNTIME unset  → Docker default runc (local dev / Docker Desktop)
    this.sandboxRuntime = process.env.SANDBOX_RUNTIME || undefined;
  }

  async onModuleInit(): Promise<void> {
    this.logger.log(
      `Initializing sandbox pool (size=${this.poolSize}, image=${this.sandboxImage}, runtime=${this.sandboxRuntime ?? 'default (runc)'})`,
    );

    // Pre-spawn containers in parallel
    const spawns = Array.from({ length: this.poolSize }, () =>
      this.spawnContainer(),
    );
    const results = await Promise.allSettled(spawns);

    let ready = 0;
    for (const r of results) {
      if (r.status === 'fulfilled') {
        this.pool.push(r.value);
        ready++;
      } else {
        this.logger.error(`Failed to spawn container: ${r.reason}`);
      }
    }

    this.logger.log(`Sandbox pool ready: ${ready}/${this.poolSize} containers`);
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    this.logger.log('Shutting down — cleaning up pool containers');

    await Promise.allSettled(
      this.pool.map((c) => this.destroyContainer(c.container)),
    );
    this.pool = [];
  }

  /**
   * Spawn a single hardened container and keep it idle.
   * The container runs with gVisor, no network, read-only root, strict limits.
   */
  private async spawnContainer(): Promise<PooledContainer> {
    // Build HostConfig — only include Runtime when explicitly configured.
    // On Docker Desktop (Windows/Mac) runsc is not available; omitting Runtime
    // falls back to the Docker default (runc), which is fine for local dev.
    const hostConfig: Record<string, any> = {
      ReadonlyRootfs: true,
      Tmpfs: { '/tmp': 'size=10m,noexec,nosuid' },
      Memory: 128 * 1024 * 1024,      // 128 MB hard cap
      MemorySwap: 128 * 1024 * 1024,  // Disable swap
      CpuQuota: 50000,                 // 0.5 CPU core
      PidsLimit: 32,                   // Prevents fork bombs
      CapDrop: ['ALL'],                // Drop all Linux capabilities
      SecurityOpt: ['no-new-privileges:true'],
      NetworkMode: 'none',
    };

    // Only set Runtime when SANDBOX_RUNTIME is configured (e.g., 'runsc' on GKE)
    if (this.sandboxRuntime) {
      hostConfig['Runtime'] = this.sandboxRuntime;
    }

    const container = await this.docker.createContainer({
      Image: this.sandboxImage,
      // Keep container alive waiting for exec calls
      Cmd: ['python3', '-c', 'import time; time.sleep(3600)'],
      AttachStdin: false,
      AttachStdout: false,
      AttachStderr: false,
      Tty: false,
      // ── Security hardening ─────────────────────────────────────────────────
      Env: [],           // Zero environment variable leakage
      NetworkDisabled: true,
      HostConfig: hostConfig,
    } as any);

    await container.start();
    return { container, id: container.id };
  }

  /**
   * Stop and remove a container gracefully, ignoring errors.
   */
  private async destroyContainer(container: Docker.Container): Promise<void> {
    try {
      await container.stop({ t: 0 });
    } catch {
      // Already stopped
    }
    try {
      await container.remove({ force: true });
    } catch {
      // Already removed
    }
  }

  /**
   * Execute Python code in a sandboxed container.
   * Pops a container from the pool, runs code via exec, then replaces container.
   */
  async execute(code: string): Promise<ExecutionResult> {
    if (this.pool.length === 0) {
      throw new ServiceUnavailableException(
        'No sandbox containers available. Please try again shortly.',
      );
    }

    const pooled = this.pool.pop()!;
    const startTime = Date.now();

    try {
      const result = await Promise.race([
        this.runExec(pooled.container, code),
        this.timeoutReject(this.executionTimeout),
      ]);

      const executionTime = Date.now() - startTime;
      return { ...result, executionTime };
    } catch (err) {
      const executionTime = Date.now() - startTime;
      if ((err as Error).message === 'EXECUTION_TIMEOUT') {
        return {
          stdout: '',
          stderr: `TimeoutError: Execution exceeded ${this.executionTimeout / 1000}s limit`,
          executionTime,
        };
      }
      throw err;
    } finally {
      // Always destroy the used container and spawn a fresh one
      this.destroyContainer(pooled.container).catch(() => {});
      if (!this.isShuttingDown) {
        this.spawnContainer()
          .then((c) => this.pool.push(c))
          .catch((e) =>
            this.logger.error(`Failed to replenish pool: ${e.message}`),
          );
      }
    }
  }

  /**
   * Run code via docker exec and parse the multiplexed stdout/stderr streams.
   * Docker's exec stream format: first 8 bytes are a header:
   *   byte[0]: stream type (1=stdout, 2=stderr)
   *   bytes[4..7]: payload length (big-endian uint32)
   */
  private async runExec(
    container: Docker.Container,
    code: string,
  ): Promise<{ stdout: string; stderr: string }> {
    const exec = await container.exec({
      Cmd: ['python3', '-c', code],
      AttachStdout: true,
      AttachStderr: true,
      AttachStdin: false,
    });

    const stream = await exec.start({ hijack: true, stdin: false });

    return new Promise((resolve, reject) => {
      let stdoutBytes = 0;
      let stderrBytes = 0;
      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];

      const readable = stream as unknown as Readable;
      let buffer = Buffer.alloc(0);

      readable.on('data', (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);

        // Parse Docker multiplexed stream frames
        while (buffer.length >= 8) {
          const streamType = buffer[0]; // 1=stdout, 2=stderr
          const payloadLength = buffer.readUInt32BE(4);

          if (buffer.length < 8 + payloadLength) break; // Wait for full frame

          const payload = buffer.slice(8, 8 + payloadLength);
          buffer = buffer.slice(8 + payloadLength);

          if (streamType === 1) {
            // stdout
            const remaining = this.maxOutputBytes - stdoutBytes;
            if (remaining > 0) {
              const slice = payload.slice(0, remaining);
              stdoutChunks.push(slice);
              stdoutBytes += slice.length;
            }
          } else if (streamType === 2) {
            // stderr
            const remaining = this.maxOutputBytes - stderrBytes;
            if (remaining > 0) {
              const slice = payload.slice(0, remaining);
              stderrChunks.push(slice);
              stderrBytes += slice.length;
            }
          }
        }
      });

      readable.on('end', () => {
        let stdout = Buffer.concat(stdoutChunks).toString('utf8');
        let stderr = Buffer.concat(stderrChunks).toString('utf8');

        if (stdoutBytes >= this.maxOutputBytes) {
          stdout += '\n[Output truncated: 50KB limit reached]';
        }
        if (stderrBytes >= this.maxOutputBytes) {
          stderr += '\n[Error output truncated: 50KB limit reached]';
        }

        resolve({ stdout, stderr });
      });

      readable.on('error', reject);
    });
  }

  private timeoutReject(ms: number): Promise<never> {
    return new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('EXECUTION_TIMEOUT')),
        ms,
      ),
    );
  }

  /**
   * Returns current pool availability for monitoring.
   */
  getPoolStatus(): { available: number; total: number } {
    return { available: this.pool.length, total: this.poolSize };
  }
}
