'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import OutputPanel, { type ExecutionStatus } from '../components/OutputPanel';
import StatusBar from '../components/StatusBar';
import { Code2, Zap, Lock, Layers } from 'lucide-react';

// Dynamically import Monaco to avoid SSR issues
const CodeEditor = dynamic(() => import('../components/CodeEditor'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-[#1e1e1e] rounded-xl border border-white/10">
      <div className="flex flex-col items-center gap-3 text-white/40">
        <div className="w-8 h-8 border-2 border-white/20 border-t-violet-500 rounded-full animate-spin" />
        <span className="text-sm">Loading editor…</span>
      </div>
    </div>
  ),
});

const DEFAULT_CODE = `# Welcome to Python Sandbox 🐍
# A secure, isolated execution environment

import numpy as np
import pandas as pd

# Quick numpy demo
arr = np.array([1, 4, 9, 16, 25])
print("Array:", arr)
print("Square roots:", np.sqrt(arr))

# Quick pandas demo
df = pd.DataFrame({
    "Name": ["Alice", "Bob", "Carol"],
    "Score": [95, 87, 92],
})
print("\\nDataFrame:")
print(df.to_string(index=False))
print("\\nAverage score:", df["Score"].mean())
`;

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function HomePage() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [status, setStatus] = useState<ExecutionStatus>('idle');
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [executionTime, setExecutionTime] = useState<number | undefined>();
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async () => {
    if (status === 'running') return;

    // Reset state
    setStatus('running');
    setStdout('');
    setStderr('');
    setExecutionTime(undefined);

    // Abort any previous request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${API_URL}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Read SSE stream using ReadableStream API
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE lines
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? ''; // Keep incomplete line in buffer

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;

          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr);

            if (event.status === 'running') {
              setStatus('running');
            } else if (event.status === 'done') {
              setStatus('done');
              setStdout(event.stdout ?? '');
              setStderr(event.stderr ?? '');
              setExecutionTime(event.executionTime);
            } else if (event.status === 'error') {
              setStatus('error');
              setStderr(event.error ?? 'Unknown error');
            } else if (event.status === 'blocked') {
              setStatus('blocked');
              setStderr(event.error ?? 'Blocked by security policy');
            }
          } catch {
            // Malformed JSON — ignore
          }
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setStatus('error');
      setStderr(`Network error: ${err.message}`);
    }
  }, [code, status]);

  // Keyboard shortcut: Ctrl+Enter
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [run]);

  return (
    <div className="min-h-screen bg-[#080c14] text-white flex flex-col">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex-shrink-0 border-b border-white/[0.06] bg-white/[0.02] backdrop-blur-sm">
        <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Code2 size={16} className="text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">Python Sandbox</h1>
              <p className="text-xs text-white/40">Secure · Isolated · Instant</p>
            </div>
          </div>

          {/* Feature pills */}
          <div className="hidden sm:flex items-center gap-2">
            {[
              { icon: Lock, label: 'gVisor Isolated' },
              { icon: Zap, label: '10s Timeout' },
              { icon: Layers, label: 'Container Pool' },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border border-white/10 text-white/50 bg-white/[0.03]"
              >
                <Icon size={11} />
                {label}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* ── Main layout ─────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="max-w-screen-2xl mx-auto w-full h-full px-4 sm:px-6 py-4 flex flex-col gap-4 flex-1">
          {/* Status / Run bar */}
          <StatusBar status={status} onRun={run} />

          {/* Editor + Output panels */}
          <div
            className="flex-1 grid gap-4"
            style={{
              gridTemplateColumns: 'clamp(400px, 60%, 900px) 1fr',
              minHeight: 0,
            }}
          >
            {/* Left: Code editor */}
            <section
              className="flex flex-col gap-2 min-h-0"
              aria-label="Code editor"
            >
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs font-medium text-white/40 uppercase tracking-widest">
                  Editor
                </span>
                <div className="flex-1 h-px bg-white/[0.06]" />
                <span className="text-[11px] text-white/20">Python 3.12</span>
              </div>
              <div className="flex-1 min-h-0">
                <CodeEditor
                  value={code}
                  onChange={setCode}
                  disabled={status === 'running'}
                />
              </div>
            </section>

            {/* Right: Output panel */}
            <section
              className="flex flex-col gap-2 min-h-0"
              aria-label="Execution output"
            >
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs font-medium text-white/40 uppercase tracking-widest">
                  Output
                </span>
                <div className="flex-1 h-px bg-white/[0.06]" />
                {executionTime !== undefined && (
                  <span className="text-[11px] text-white/20">
                    {executionTime}ms
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <OutputPanel
                  stdout={stdout}
                  stderr={stderr}
                  status={status}
                  executionTime={executionTime}
                />
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="flex-shrink-0 border-t border-white/[0.06] py-3 px-6">
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between text-[11px] text-white/25">
          <span>Python Sandbox — secure code execution on Docker + gVisor</span>
          <span>Rate limit: 10 req/min · Max 10KB input · 50KB output</span>
        </div>
      </footer>
    </div>
  );
}
