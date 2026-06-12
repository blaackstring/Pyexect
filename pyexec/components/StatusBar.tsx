'use client';

import clsx from 'clsx';
import { Play, Loader2, Shield, Cpu } from 'lucide-react';
import type { ExecutionStatus } from './OutputPanel';

interface StatusBarProps {
  status: ExecutionStatus;
  onRun: () => void;
  poolAvailable?: number;
  poolTotal?: number;
}

const STATUS_TEXT: Record<ExecutionStatus, string> = {
  idle: 'Ready to execute',
  running: 'Executing in sandbox…',
  done: 'Execution complete',
  error: 'Execution failed',
  blocked: 'Blocked by security policy',
};

export default function StatusBar({
  status,
  onRun,
  poolAvailable,
  poolTotal,
}: StatusBarProps) {
  const isRunning = status === 'running';

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-[#0d1117]/80 border border-white/10 rounded-xl backdrop-blur-sm">
      {/* Left: Security badge + status text */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-emerald-400/70 text-xs">
          <Shield size={12} />
          <span>gVisor · Isolated</span>
        </div>

        <div className="w-px h-4 bg-white/10" />

        <div className="flex items-center gap-2 text-sm">
          <span
            className={clsx('w-2 h-2 rounded-full flex-shrink-0', {
              'bg-white/20': status === 'idle',
              'bg-yellow-400 animate-pulse': status === 'running',
              'bg-emerald-400': status === 'done',
              'bg-red-400': status === 'error',
              'bg-orange-400': status === 'blocked',
            })}
          />
          <span
            className={clsx('font-medium transition-colors', {
              'text-white/50': status === 'idle',
              'text-yellow-300': status === 'running',
              'text-emerald-300': status === 'done',
              'text-red-300': status === 'error',
              'text-orange-300': status === 'blocked',
            })}
          >
            {STATUS_TEXT[status]}
          </span>
        </div>

        {/* Pool indicator */}
        {poolAvailable !== undefined && poolTotal !== undefined && (
          <>
            <div className="w-px h-4 bg-white/10" />
            <div className="flex items-center gap-1.5 text-xs text-white/40">
              <Cpu size={11} />
              <span>
                {poolAvailable}/{poolTotal} containers
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right: Run button */}
      <button
        id="run-button"
        onClick={onRun}
        disabled={isRunning}
        className={clsx(
          'flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 select-none',
          isRunning
            ? 'bg-white/5 text-white/30 cursor-not-allowed'
            : 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 hover:shadow-lg hover:shadow-indigo-500/25 active:scale-95',
        )}
        title="Run (Ctrl+Enter)"
      >
        {isRunning ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            Running…
          </>
        ) : (
          <>
            <Play size={15} className="fill-white" />
            Run
            <kbd className="ml-1 text-[10px] opacity-60 font-normal bg-white/10 px-1.5 py-0.5 rounded">
              ⌃↵
            </kbd>
          </>
        )}
      </button>
    </div>
  );
}
