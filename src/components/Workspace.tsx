import React, { useState, useEffect } from "react";
import { FileExplorer } from "./FileExplorer";
import { Terminal } from "./Terminal";

interface WorkspaceProps {
  workspace: any;
  refreshTrigger?: number;
  terminalOutput?: string[];
}

export function Workspace({ workspace, refreshTrigger = 0, terminalOutput = [] }: WorkspaceProps) {
  const [files, setFiles] = useState<any[]>([]);

  const fetchFiles = async () => {
    const res = await fetch(`/api/workspaces/${workspace.id}/files`);
    const data = await res.json();
    setFiles(data);
  };

  useEffect(() => {
    fetchFiles();
  }, [workspace.id, refreshTrigger]);

  return (
    <div className="flex h-full overflow-hidden">
      <div className="w-48 border-r border-white/5 bg-[#0f0f0f] flex flex-col shrink-0">
        <div className="h-10 flex items-center px-4 border-b border-white/5 shrink-0">
          <h3 className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Explorer</h3>
        </div>
        <div className="flex-1 overflow-y-auto">
          <FileExplorer files={files} />
        </div>
      </div>
      
      <div className="flex-1 flex flex-col bg-[#0a0a0a] min-w-0">
        <div className="h-10 border-b border-white/5 flex items-center px-4 gap-6 bg-[#0f0f0f]/50 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-white/20 uppercase text-[10px] font-bold">Status</span>
            <div className="text-emerald-400 flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Running
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-white/20 uppercase text-[10px] font-bold">Mem</span>
            <span className="text-white/80 font-mono">124MB / 2GB</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-white/20 uppercase text-[10px] font-bold">CPU</span>
            <span className="text-white/80 font-mono">0.2%</span>
          </div>
        </div>
        
        <div className="flex-1 flex flex-col relative">
          <Terminal output={terminalOutput} />
        </div>
      </div>
    </div>
  );
}
