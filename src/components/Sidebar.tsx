import React, { useState } from "react";
import { Plus, Brain, ChevronRight, Settings, Zap, Users, CheckCircle2 } from "lucide-react";
import { cn } from "../lib/utils";

interface SidebarProps {
  agents: any[];
  activeAgent: any;
  setActiveAgent: (a: any) => void;
  onCreateAgent: (name: string, description: string, templateId: string) => void;
  activeSessions?: Record<string, string>;
  currentSocketId?: string;
  onSettingsClick: () => void;
}

export function Sidebar({ 
  agents, 
  activeAgent, 
  setActiveAgent, 
  onCreateAgent,
  activeSessions = {},
  currentSocketId,
  onSettingsClick
}: SidebarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTemplate, setNewTemplate] = useState("default");
  const [templates, setTemplates] = useState<any[]>([]);

  React.useEffect(() => {
    fetch("/api/sandbox-templates")
      .then(res => res.json())
      .then(data => setTemplates(data));
  }, []);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      onCreateAgent(newName.trim(), newDesc.trim() || "A new intelligent agent.", newTemplate);
      setNewName("");
      setNewDesc("");
      setNewTemplate("default");
      setIsCreating(false);
    }
  };

  return (
    <aside className="w-48 border-r border-white/5 bg-[#0f0f0f] flex flex-col shrink-0">
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center">
            <Zap className="w-3 h-3 text-black fill-current" />
          </div>
          <span className="font-bold text-xs tracking-tight">AGENTS</span>
        </div>

        <div className="flex items-center justify-between mb-4 px-1">
          <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Your Agents</span>
          <button 
            onClick={() => setIsCreating(true)}
            className="p-1 hover:bg-white/5 rounded transition-colors"
          >
            <Plus className="w-3 h-3 text-white/40" />
          </button>
        </div>

        <div className="space-y-1 flex-1 overflow-y-auto">
          {agents.map((a) => {
            const isBusy = activeSessions[a.id] && activeSessions[a.id] !== currentSocketId;
            const isCurrent = activeAgent?.id === a.id;
            
            return (
              <button
                key={a.id}
                onClick={() => setActiveAgent(a)}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all group",
                  isCurrent ? "bg-emerald-500/10 text-emerald-400" : "text-white/60 hover:bg-white/5 hover:text-white"
                )}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="relative flex-shrink-0">
                    <Brain className={cn("w-4 h-4", isCurrent ? "text-emerald-400" : "text-white/20")} />
                    {isBusy ? (
                      <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#0f0f0f] rounded-full flex items-center justify-center">
                        <Users className="w-2 h-2 text-amber-500" />
                      </div>
                    ) : (
                      <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#0f0f0f] rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-2 h-2 text-emerald-500" />
                      </div>
                    )}
                  </div>
                  <span className="truncate font-medium">{a.name}</span>
                </div>
                <ChevronRight className={cn("w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity", isCurrent && "opacity-100")} />
              </button>
            );
          })}
          {agents.length === 0 && !isCreating && (
            <div className="text-center p-4 text-xs text-white/20 border border-dashed border-white/10 rounded-lg mt-2">
              No agents yet.<br/>Click + to create one.
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-white/5">
        <button 
          onClick={onSettingsClick}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-white/40 hover:bg-white/5 hover:text-white transition-colors"
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </div>

      {isCreating && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#141414] border border-white/10 p-6 rounded-xl w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-medium text-white mb-4">Create New Agent</h2>
            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1">Name</label>
                <input
                  autoFocus
                  className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                  placeholder="e.g., Frontend Developer"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1">Description</label>
                <textarea
                  className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 resize-none h-20"
                  placeholder="What does this agent do?"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1">Sandbox Template</label>
                <select
                  className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 text-white/80"
                  value={newTemplate}
                  onChange={(e) => setNewTemplate(e.target.value)}
                >
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button type="button" onClick={() => setIsCreating(false)} className="px-4 py-2 text-xs text-white/60 hover:text-white">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs bg-emerald-500 text-black font-medium rounded-lg hover:bg-emerald-400">Create Agent</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}
