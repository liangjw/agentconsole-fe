import React from "react";
import { File, Folder, ChevronRight, ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

interface FileExplorerProps {
  files: any[];
}

export function FileExplorer({ files }: FileExplorerProps) {
  return (
    <div className="py-2">
      {files.map((file, i) => (
        <FileItem key={i} item={file} depth={0} />
      ))}
    </div>
  );
}

function FileItem({ item, depth }: { item: any, depth: number }) {
  const [isOpen, setIsOpen] = React.useState(item.name === "memory");

  if (item.type === "directory") {
    return (
      <div>
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center gap-2 px-4 py-1.5 hover:bg-white/5 text-xs text-white/60 transition-colors"
          style={{ paddingLeft: `${(depth + 1) * 16}px` }}
        >
          {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          <Folder className={cn("w-3.5 h-3.5", item.name === "memory" ? "text-emerald-400" : "text-blue-400")} />
          <span className="truncate">{item.name}</span>
        </button>
        {isOpen && item.children && (
          <div>
            {item.children.map((child: any, i: number) => (
              <FileItem key={i} item={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div 
      className="flex items-center gap-2 px-4 py-1.5 hover:bg-white/5 text-xs text-white/40 cursor-default"
      style={{ paddingLeft: `${(depth + 1) * 16 + 16}px` }}
    >
      <File className="w-3.5 h-3.5 text-white/20" />
      <span className="truncate">{item.name}</span>
    </div>
  );
}
