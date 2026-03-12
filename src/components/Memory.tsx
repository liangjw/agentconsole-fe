import React, { useState, useEffect } from "react";
import { Brain, FileText, Search, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "../lib/utils";

interface MemoryProps {
  workspace: any;
}

export function Memory({ workspace }: MemoryProps) {
  const [memories, setMemories] = useState<any[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<any>(null);

  const fetchMemories = async () => {
    const res = await fetch(`/api/workspaces/${workspace.id}/memory`);
    const data = await res.json();
    setMemories(data);
    if (data.length > 0 && !selectedMemory) {
      setSelectedMemory(data[0]);
    }
  };

  useEffect(() => {
    fetchMemories();
  }, [workspace.id]);

  return (
    <div className="flex h-full overflow-hidden bg-[#0a0a0a]">
      {/* List */}
      <div className="w-80 border-r border-white/5 bg-[#0f0f0f] flex flex-col">
        <div className="p-6 border-b border-white/5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Memory Bank</h3>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
            <input 
              className="w-full bg-white/5 border border-white/5 rounded-lg pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
              placeholder="Search memories..."
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {memories.map((m, i) => (
            <button
              key={i}
              onClick={() => setSelectedMemory(m)}
              className={cn(
                "w-full text-left p-4 rounded-xl transition-all group",
                selectedMemory?.name === m.name ? "bg-white/5 border border-white/10" : "hover:bg-white/5 border border-transparent"
              )}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center border transition-colors",
                  selectedMemory?.name === m.name ? "bg-emerald-500/10 border-emerald-500/20" : "bg-white/5 border-white/5"
                )}>
                  <FileText className={cn("w-4 h-4", selectedMemory?.name === m.name ? "text-emerald-400" : "text-white/20")} />
                </div>
                <div className="flex-1 overflow-hidden">
                  <div className="text-sm font-medium truncate">{m.name}</div>
                  <div className="text-[10px] text-white/20 uppercase tracking-wider">Markdown</div>
                </div>
              </div>
              <p className="text-xs text-white/30 line-clamp-2 leading-relaxed">
                {m.content.substring(0, 100)}...
              </p>
            </button>
          ))}
          {memories.length === 0 && (
            <div className="p-8 text-center opacity-20">
              <Brain className="w-8 h-8 mx-auto mb-2" />
              <p className="text-xs">No memories found in this sandbox.</p>
            </div>
          )}
        </div>
      </div>

      {/* Editor/Viewer */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedMemory ? (
          <>
            <div className="h-14 border-b border-white/5 px-6 flex items-center justify-between bg-[#0f0f0f]">
              <div className="flex items-center gap-3 flex-1">
                <FileText className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-medium">{selectedMemory?.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <button className="p-2 hover:bg-white/5 rounded-lg text-white/40 hover:text-white transition-all">
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto bg-[#0a0a0a]">
              <div className="p-12">
                <div className="max-w-3xl mx-auto">
                  <div className="markdown-body prose prose-invert max-w-none">
                    <ReactMarkdown>
                      {selectedMemory?.content || ""}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center opacity-20">
            <Brain className="w-12 h-12 mb-4" />
            <p className="text-sm">Select a memory to view.</p>
          </div>
        )}
      </div>
    </div>
  );
}
