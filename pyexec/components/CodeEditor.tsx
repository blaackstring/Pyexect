'use client';

import Editor from '@monaco-editor/react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function CodeEditor({ value, onChange, disabled = false }: CodeEditorProps) {
  return (
    <div className="relative h-full w-full rounded-xl overflow-hidden border border-white/10">
      {disabled && (
        <div className="absolute inset-0 z-10 bg-black/30 backdrop-blur-[1px] flex items-center justify-center">
          <div className="flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-2 text-sm text-white/70">
            <span className="inline-block w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
            Executing…
          </div>
        </div>
      )}
      <Editor
        height="100%"
        language="python"
        value={value}
        onChange={(v) => onChange(v ?? '')}
        theme="vs-dark"
        options={{
          fontSize: 14,
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          lineNumbers: 'on',
          glyphMargin: false,
          folding: true,
          lineDecorationsWidth: 4,
          lineNumbersMinChars: 3,
          renderLineHighlight: 'gutter',
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          smoothScrolling: true,
          padding: { top: 16, bottom: 16 },
          readOnly: disabled,
          wordWrap: 'on',
          tabSize: 4,
          insertSpaces: true,
          bracketPairColorization: { enabled: true },
          automaticLayout: true,
        }}
      />
    </div>
  );
}
