'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Terminal, AlertTriangle, Clock, ChevronRight } from 'lucide-react';

export type ExecutionStatus = 'idle' | 'running' | 'done' | 'error' | 'blocked';

interface OutputPanelProps {
  stdout: string;
  stderr: string;
  status: ExecutionStatus;
  executionTime?: number;
}

const STATUS_BADGE: Record<ExecutionStatus, { label: string; className: string }> = {
  idle: { label: 'Ready', className: 'bg-white/10 text-white/50' },
  running: { label: 'Running', className: 'bg-yellow-500/20 text-yellow-300 animate-pulse' },
  done: { label: 'Done', className: 'bg-emerald-500/20 text-emerald-300' },
  error: { label: 'Error', className: 'bg-red-500/20 text-red-300' },
  blocked: { label: 'Blocked', className: 'bg-orange-500/20 text-orange-300' },
};

export default function OutputPanel({ stdout, stderr, status, executionTime }: OutputPanelProps) {
  const [activeTab, setActiveTab] = useState<'output' | 'errors'>('output');
  const outputRef = useRef<HTMLPreElement>(null);
  const errorsRef = useRef<HTMLPreElement>(null);

  // Auto-scroll as output streams in
  useEffect(() => {
    if (activeTab === 'output' && outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [stdout, activeTab]);

  useEffect(() => {
    if (activeTab === 'errors' && errorsRef.current) {
      errorsRef.current.scrollTop = errorsRef.current.scrollHeight;
    }
  }, [stderr, activeTab]);

  // Auto-switch to errors tab if there's stderr content and no stdout
  useEffect(() => {
    if (status === 'done' && stderr && !stdout) {
      setActiveTab('errors');
    }
  }, [status, stderr, stdout]);

  const badge = STATUS_BADGE[status];

  return (
    <div className="flex flex-col h-full bg-[#0d1117] rounded-xl border border-white/10 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-white/[0.03]">
        <div className="flex items-center gap-3">
          {/* Tabs */}
          <button
            id="tab-output"
            onClick={() => setActiveTab('output')}
            className={clsx(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'output'
                ? 'bg-white/10 text-white'
                : 'text-white/40 hover:text-white/60 hover:bg-white/5',
            )}
          >
            <Terminal size={14} />
            Output
            {stdout && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            )}
          </button>
          <button
            id="tab-errors"
            onClick={() => setActiveTab('errors')}
            className={clsx(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'errors'
                ? 'bg-white/10 text-white'
                : 'text-white/40 hover:text-white/60 hover:bg-white/5',
            )}
          >
            <AlertTriangle size={14} />
            Errors
            {stderr && (
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Execution time */}
          {executionTime !== undefined && status === 'done' && (
            <div className="flex items-center gap-1 text-xs text-white/40">
              <Clock size={11} />
              {executionTime}ms
            </div>
          )}
          {/* Status badge */}
          <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', badge.className)}>
            {badge.label}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {/* Output Tab */}
        <div className={clsx('h-full', activeTab !== 'output' && 'hidden')}>
          {stdout ? (
            <pre
              ref={outputRef}
              id="output-stdout"
              className="h-full overflow-auto p-4 text-sm text-emerald-300 font-mono leading-relaxed whitespace-pre-wrap break-words"
              style={{ fontFamily: "'JetBrains Mono', 'Fira Code', monospace" }}
            >
              {stdout}
            </pre>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-white/20 gap-3">
              <Terminal size={32} strokeWidth={1} />
              <p className="text-sm">
                {status === 'running' ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-yellow-400 animate-ping" />
                    Waiting for output…
                  </span>
                ) : (
                  'No output yet — run some code!'
                )}
              </p>
            </div>
          )}
        </div>

        {/* Errors Tab */}
        <div className={clsx('h-full', activeTab !== 'errors' && 'hidden')}>
          {stderr ? (
            <pre
              ref={errorsRef}
              id="output-stderr"
              className="h-full overflow-auto p-4 text-sm text-red-400 font-mono leading-relaxed whitespace-pre-wrap break-words"
              style={{ fontFamily: "'JetBrains Mono', 'Fira Code', monospace" }}
            >
              {stderr}
            </pre>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-white/20 gap-3">
              <AlertTriangle size={32} strokeWidth={1} />
              <p className="text-sm">No errors — great!</p>
            </div>
          )}
        </div>
      </div>

      {/* Running indicator strip */}
      {status === 'running' && (
        <div className="h-0.5 bg-gradient-to-r from-transparent via-yellow-400 to-transparent animate-pulse" />
      )}
    </div>
  );
}
