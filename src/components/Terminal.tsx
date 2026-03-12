import React, { useRef, useEffect } from "react";
import { Terminal as TerminalIcon } from "lucide-react";

interface TerminalProps {
  output: string[];
}

export function Terminal({ output }: TerminalProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [output]);

  return (
    <div className="h-full flex flex-col bg-black font-mono text-xs">
      <div className="h-8 bg-[#0f0f0f] border-b border-white/5 flex items-center px-4 gap-2">
        <TerminalIcon className="w-3 h-3 text-white/40" />
        <span className="text-[10px] text-white/40 uppercase tracking-widest">Terminal (Read-only)</span>
      </div>
      
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-1 text-white/80">
        {output.length === 0 ? (
          <div className="text-white/30 italic">Waiting for agent execution...</div>
        ) : (
          output.map((line, i) => (
            <div key={i} className="whitespace-pre-wrap break-all">
              {line}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
