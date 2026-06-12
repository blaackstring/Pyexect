import {
  Controller,
  Post,
  Body,
  Res,
  UseGuards,
  Get,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Response } from 'express';
import { ExecuteDto } from './dto/execute.dto';
import { ExecutionService } from './execution.service';

/**
 * Dangerous patterns blocked BEFORE hitting the sandbox.
 * This is a static AST-level pre-check as a defence-in-depth layer.
 */
const BANNED_PATTERNS = [
  'subprocess',
  'os.system',
  'os.popen',
  'socket.',
  '__import__',
  'ctypes',
  'pickle',
  'marshal',
  'importlib',
  'eval(',
  'exec(',
  '__builtins__',
  'open(',
  'shutil',
  'pty',
  'multiprocessing',
];

function streamSSE(res: Response, data: object): void {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

@Controller()
@UseGuards(ThrottlerGuard)
export class ExecutionController {
  constructor(private readonly executionService: ExecutionService) {}


  @Post('execute')
  async execute(
    @Body() body: ExecuteDto,
    @Res() res: Response,
  ): Promise<void> {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
    res.flushHeaders();

    const { code } = body;

// gaurd-1
    if (code.length > 10000) {
      streamSSE(res, { error: 'Code too large (max 10,000 characters)', status: 'error' });
      res.end();
      return;
    }

    // ── guard 2: Static banned-pattern check ─────────────────────────────────
    const lowerCode = code.toLowerCase();
    for (const pattern of BANNED_PATTERNS) {
      if (lowerCode.includes(pattern.toLowerCase())) {
        streamSSE(res, {
          error: `Blocked: dangerous pattern detected — "${pattern}"`,
          status: 'blocked',
        });
        res.end();
        return;
      }
    }

    // ── Execute in sandbox ───────────────────────────────────────────────────
    streamSSE(res, { status: 'running' });

    try {
      const result = await this.executionService.run(code);
      streamSSE(res, {
        stdout: result.stdout,
        stderr: result.stderr,
        executionTime: result.executionTime,
        status: 'done',
      });
    } catch (err: any) {
      streamSSE(res, {
        error: err.message || 'Execution failed',
        status: 'error',
      });
    } finally {
      res.end();
    }
  }

  /**
   * GET /health — liveness probe for Cloud Run
   */
  @Get('health')
  health() {
    const pool = this.executionService.getPoolStatus();
    return {
      status: 'ok',
      pool,
      timestamp: new Date().toISOString(),
    };
  }
}
