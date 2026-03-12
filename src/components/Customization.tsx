import React, { useState, useEffect } from "react";
import { Save, FileText } from "lucide-react";
import { cn } from "../lib/utils";

export function Customization({ workspace }: { workspace: { id: string } }) {
  const [files, setFiles] = useState<Record<string, string>>({
    "user.md": "", "soul.md": "", "identity.md": "", "agent.md": ""
  });
  const [activeFile, setActiveFile] = useState("user.md");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/workspaces/${workspace.id}/customization`)
      .then(res => res.json())
      .then(data => {
        setFiles(prev => ({ ...prev, ...data }));
      });
  }, [workspace.id]);

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/workspaces/${workspace.id}/customization`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file: activeFile, content: files[activeFile] })
    });
    setSaving(false);
  };

  return (
    <div className="flex h-full bg-[#0a0a0a] text-white">
      <div className="w-48 border-r border-white/5 bg-[#0f0f0f] p-2 flex flex-col gap-1">
        <div className="px-2 py-2 text-xs font-bold text-white/40 uppercase tracking-wider mb-2">Files</div>
        {["user.md", "soul.md", "identity.md", "agent.md"].map(f => (
          <button
            key={f}
            onClick={() => setActiveFile(f)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left",
              activeFile === f ? "bg-emerald-500/10 text-emerald-400" : "text-white/60 hover:bg-white/5 hover:text-white"
            )}
          >
            <FileText className="w-4 h-4" />
            {f}
          </button>
        ))}
      </div>
      <div className="flex-1 flex flex-col">
        <div className="h-12 border-b border-white/5 flex items-center justify-between px-4 bg-[#0f0f0f]">
          <span className="text-sm font-medium text-white/80">{activeFile}</span>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
        <textarea
          value={files[activeFile]}
          onChange={(e) => setFiles({ ...files, [activeFile]: e.target.value })}
          className="flex-1 w-full bg-transparent p-4 text-sm text-white/80 focus:outline-none resize-none font-mono leading-relaxed"
          spellCheck={false}
        />
      </div>
    </div>
  );
}
