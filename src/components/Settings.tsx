import React, { useState, useEffect } from "react";
import { Settings as SettingsIcon, Plus, Trash2, Box } from "lucide-react";

export function Settings() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newImage, setNewImage] = useState("");
  const [newConfig, setNewConfig] = useState("");

  const fetchTemplates = async () => {
    const res = await fetch("/api/sandbox-templates");
    const data = await res.json();
    setTemplates(data);
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newImage.trim()) return;

    await fetch("/api/sandbox-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        image: newImage,
        config: newConfig || "{}"
      })
    });

    setNewName("");
    setNewImage("");
    setNewConfig("");
    setIsCreating(false);
    fetchTemplates();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this template?")) return;
    await fetch(`/api/sandbox-templates/${id}`, { method: "DELETE" });
    fetchTemplates();
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0a0a0a] text-white overflow-hidden">
      <header className="h-14 border-b border-white/5 bg-[#0f0f0f] px-6 shrink-0 flex items-center gap-3">
        <SettingsIcon className="w-5 h-5 text-emerald-400" />
        <h1 className="text-sm font-medium">Settings</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-3xl mx-auto space-y-8">
          
          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-medium flex items-center gap-2">
                  <Box className="w-5 h-5 text-white/60" />
                  Sandbox Templates
                </h2>
                <p className="text-xs text-white/40 mt-1">Configure environments available for new agents.</p>
              </div>
              <button 
                onClick={() => setIsCreating(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg text-xs font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Template
              </button>
            </div>

            {isCreating && (
              <form onSubmit={handleCreate} className="bg-white/5 border border-white/10 rounded-xl p-4 mb-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1">Template Name</label>
                    <input
                      required
                      className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                      placeholder="e.g., Node.js 18"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1">Docker Image</label>
                    <input
                      required
                      className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                      placeholder="e.g., node:18-alpine"
                      value={newImage}
                      onChange={e => setNewImage(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1">Additional Config (JSON)</label>
                  <textarea
                    className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono h-24"
                    placeholder="{}"
                    value={newConfig}
                    onChange={e => setNewConfig(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setIsCreating(false)} className="px-4 py-2 text-xs text-white/60 hover:text-white">Cancel</button>
                  <button type="submit" className="px-4 py-2 text-xs bg-emerald-500 text-black font-medium rounded-lg hover:bg-emerald-400">Save Template</button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {templates.map(t => (
                <div key={t.id} className="bg-[#0f0f0f] border border-white/5 rounded-xl p-4 flex items-start justify-between group">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-medium">{t.name}</h3>
                      {t.id === 'default' && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-white/60">Default</span>
                      )}
                    </div>
                    <p className="text-xs text-white/40 font-mono">{t.image}</p>
                  </div>
                  {t.id !== 'default' && (
                    <button 
                      onClick={() => handleDelete(t.id)}
                      className="p-2 text-white/20 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}
