import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import Database from "better-sqlite3";
import multer from "multer";
import AdmZip from "adm-zip";
import http from "http";
import { Server } from "socket.io";

const execAsync = promisify(exec);
const db = new Database("agent_cluster.db");

try {
  db.prepare("SELECT source_type FROM skills LIMIT 1").get();
} catch (e) {
  console.log("Migrating database schema for skills...");
  db.exec(`
    DROP TABLE IF EXISTS agent_skills;
    DROP TABLE IF EXISTS skills;
  `);
}

// Initialize DB
db.exec(`
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT,
    description TEXT,
    model TEXT DEFAULT 'gemini-3-flash-preview',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    agent_id TEXT UNIQUE,
    path TEXT,
    mock_fs TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(agent_id) REFERENCES agents(id)
  );
  CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    name TEXT,
    description TEXT,
    source_type TEXT DEFAULT 'builtin',
    source_path TEXT,
    code TEXT
  );
  CREATE TABLE IF NOT EXISTS agent_skills (
    agent_id TEXT,
    skill_id TEXT,
    PRIMARY KEY(agent_id, skill_id),
    FOREIGN KEY(agent_id) REFERENCES agents(id),
    FOREIGN KEY(skill_id) REFERENCES skills(id)
  );
  CREATE TABLE IF NOT EXISTS sandbox_templates (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE,
    image TEXT,
    config TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  db.exec("ALTER TABLE workspaces ADD COLUMN mock_fs TEXT DEFAULT '[]'");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE agents ADD COLUMN sandbox_template_id TEXT DEFAULT 'default'");
} catch (e) {
  // Column already exists
}

// Seed default skills
const seedSkills = db.prepare("SELECT COUNT(*) as count FROM skills").get() as any;
if (seedSkills.count === 0) {
  const insertSkill = db.prepare("INSERT INTO skills (id, name, description, source_type, code) VALUES (?, ?, ?, ?, ?)");
  insertSkill.run(
    "web-search",
    "Web Search",
    "Allows the agent to search the web for information.",
    "builtin",
    "// Web search implementation"
  );
  insertSkill.run(
    "data-viz",
    "Data Visualization",
    "Allows the agent to generate charts and graphs.",
    "builtin",
    "// Data viz implementation"
  );
}

// Seed default sandbox template
const seedTemplates = db.prepare("SELECT COUNT(*) as count FROM sandbox_templates").get() as any;
if (seedTemplates.count === 0) {
  db.prepare("INSERT INTO sandbox_templates (id, name, image, config) VALUES (?, ?, ?, ?)").run(
    "default", "Default (Ubuntu)", "ubuntu:latest", "{}"
  );
}

const WORKSPACES_ROOT = path.join(process.cwd(), "workspaces");
if (!fs.existsSync(WORKSPACES_ROOT)) {
  fs.mkdirSync(WORKSPACES_ROOT);
}

const SKILLS_ROOT = path.join(process.cwd(), "skills_data");
if (!fs.existsSync(SKILLS_ROOT)) {
  fs.mkdirSync(SKILLS_ROOT);
}

const upload = multer({ dest: "uploads/" });

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: "*" }
  });
  const PORT = 3000;

  // Track agent sessions: agentId -> socketId
  const activeAgentSessions = new Map<string, string>();

  io.on("connection", (socket) => {
    // Send initial status
    socket.emit("agent_status_update", Object.fromEntries(activeAgentSessions));

    socket.on("join_agent", (agentId, callback) => {
      if (activeAgentSessions.has(agentId) && activeAgentSessions.get(agentId) !== socket.id) {
        // Agent is busy with someone else
        callback({ success: false, error: "Agent is currently busy with another user." });
        return;
      }
      
      // Assign agent to this user
      activeAgentSessions.set(agentId, socket.id);
      io.emit("agent_status_update", Object.fromEntries(activeAgentSessions));
      callback({ success: true });
    });

    socket.on("leave_agent", (agentId) => {
      if (activeAgentSessions.get(agentId) === socket.id) {
        activeAgentSessions.delete(agentId);
        io.emit("agent_status_update", Object.fromEntries(activeAgentSessions));
      }
    });

    socket.on("disconnect", () => {
      // Remove any sessions owned by this socket
      let changed = false;
      for (const [agentId, socketId] of activeAgentSessions.entries()) {
        if (socketId === socket.id) {
          activeAgentSessions.delete(agentId);
          changed = true;
        }
      }
      if (changed) {
        io.emit("agent_status_update", Object.fromEntries(activeAgentSessions));
      }
    });
  });

  fs.writeFileSync("key.txt", JSON.stringify(process.env, null, 2));

  app.use(express.json());

  // API Routes
  app.get("/api/agents", (req, res) => {
    const agents = db.prepare(`
      SELECT a.*, w.id as workspace_id 
      FROM agents a 
      LEFT JOIN workspaces w ON a.id = w.agent_id
    `).all();
    res.json(agents);
  });

  app.post("/api/agents", (req, res) => {
    try {
      const { name, description, sandbox_template_id } = req.body;
      const agentId = Math.random().toString(36).substring(7);
      const workspaceId = `ws_${agentId}`;
      const templateId = sandbox_template_id || 'default';
      
      const insertAgent = db.prepare("INSERT INTO agents (id, name, description, sandbox_template_id) VALUES (?, ?, ?, ?)");
      const insertWorkspace = db.prepare("INSERT INTO workspaces (id, agent_id, path) VALUES (?, ?, ?)");
      
      const transaction = db.transaction(() => {
        insertAgent.run(agentId, name, description, templateId);
        insertWorkspace.run(workspaceId, agentId, path.join(WORKSPACES_ROOT, workspaceId));
      });
      
      transaction();

      const workspacePath = path.join(WORKSPACES_ROOT, workspaceId);
      if (!fs.existsSync(workspacePath)) {
        fs.mkdirSync(workspacePath);
        fs.mkdirSync(path.join(workspacePath, "memory"));
        
        // Create customization folder and default files
        const customPath = path.join(workspacePath, "customization");
        fs.mkdirSync(customPath);
        fs.writeFileSync(path.join(customPath, "user.md"), "# User\nDescribe the user here.");
        fs.writeFileSync(path.join(customPath, "soul.md"), "# Soul\nDescribe the agent's personality and soul.");
        fs.writeFileSync(path.join(customPath, "identity.md"), "# Identity\nDescribe the agent's identity and persona.");
        fs.writeFileSync(path.join(customPath, "agent.md"), "# Agent Mechanism\nDescribe how the agent operates.");
      }
      
      res.json({ id: agentId, workspace_id: workspaceId });
    } catch (error: any) {
      console.error("Error creating agent:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/sandbox-templates", (req, res) => {
    const templates = db.prepare("SELECT * FROM sandbox_templates").all();
    res.json(templates);
  });

  app.post("/api/sandbox-templates", (req, res) => {
    try {
      const { name, image, config } = req.body;
      const id = Math.random().toString(36).substring(7);
      db.prepare("INSERT INTO sandbox_templates (id, name, image, config) VALUES (?, ?, ?, ?)").run(id, name, image, config);
      res.json({ success: true, id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/sandbox-templates/:id", (req, res) => {
    if (req.params.id === 'default') {
      return res.status(400).json({ error: "Cannot delete default template" });
    }
    db.prepare("DELETE FROM sandbox_templates WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/agents/:id/skills", (req, res) => {
    const skills = db.prepare(`
      SELECT s.* FROM skills s
      JOIN agent_skills ask ON s.id = ask.skill_id
      WHERE ask.agent_id = ?
    `).all(req.params.id);
    res.json(skills);
  });

  app.post("/api/agents/:id/skills", (req, res) => {
    const { skillId, active } = req.body;
    if (active) {
      db.prepare("INSERT OR IGNORE INTO agent_skills (agent_id, skill_id) VALUES (?, ?)").run(req.params.id, skillId);
    } else {
      db.prepare("DELETE FROM agent_skills WHERE agent_id = ? AND skill_id = ?").run(req.params.id, skillId);
    }
    res.json({ success: true });
  });

  app.get("/api/workspaces/:id/files", (req, res) => {
    const workspace = db.prepare("SELECT mock_fs FROM workspaces WHERE id = ?").get(req.params.id) as any;
    if (!workspace) return res.status(404).json({ error: "Not found" });

    const mockFs = JSON.parse(workspace.mock_fs || "[]");
    
    // Convert flat list of { path, content } to nested tree
    const root: any[] = [];
    
    // Add real memory files to the mock file tree
    const memoryPath = path.join(WORKSPACES_ROOT, req.params.id, "memory");
    if (fs.existsSync(memoryPath)) {
      const memoryFiles = fs.readdirSync(memoryPath).filter(f => f.endsWith(".md"));
      for (const f of memoryFiles) {
        mockFs.push({ path: `memory/${f}`, content: "" });
      }
    }
    
    for (const file of mockFs) {
      const parts = file.path.split('/').filter(Boolean);
      let currentLevel = root;
      
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isFile = i === parts.length - 1;
        
        let existing = currentLevel.find(item => item.name === part);
        
        if (!existing) {
          existing = {
            name: part,
            type: isFile ? "file" : "directory",
            path: parts.slice(0, i + 1).join('/'),
            children: isFile ? undefined : []
          };
          currentLevel.push(existing);
        }
        
        if (!isFile) {
          currentLevel = existing.children;
        }
      }
    }

    res.json(root);
  });

  app.post("/api/workspaces/:id/execute", async (req, res) => {
    const { command } = req.body;
    const workspacePath = path.join(WORKSPACES_ROOT, req.params.id);
    
    try {
      const { stdout, stderr } = await execAsync(command, { cwd: workspacePath });
      res.json({ stdout, stderr });
    } catch (error: any) {
      res.json({ stdout: error.stdout, stderr: error.stderr || error.message });
    }
  });

  app.get("/api/workspaces/:id/memory", (req, res) => {
    const memoryPath = path.join(WORKSPACES_ROOT, req.params.id, "memory");
    if (!fs.existsSync(memoryPath)) return res.json([]);
    const files = fs.readdirSync(memoryPath).filter(f => f.endsWith(".md"));
    const memories = files.map(f => ({
      name: f,
      content: fs.readFileSync(path.join(memoryPath, f), "utf-8")
    }));
    res.json(memories);
  });

  app.get("/api/workspaces/:id/customization", (req, res) => {
    const customPath = path.join(WORKSPACES_ROOT, req.params.id, "customization");
    if (!fs.existsSync(customPath)) return res.json({});
    const files = ["user.md", "soul.md", "identity.md", "agent.md"];
    const result: Record<string, string> = {};
    for (const f of files) {
      const fp = path.join(customPath, f);
      result[f] = fs.existsSync(fp) ? fs.readFileSync(fp, "utf-8") : "";
    }
    res.json(result);
  });

  app.post("/api/workspaces/:id/customization", (req, res) => {
    const { file, content } = req.body;
    if (!["user.md", "soul.md", "identity.md", "agent.md"].includes(file)) {
      return res.status(400).json({ error: "Invalid file" });
    }
    const customPath = path.join(WORKSPACES_ROOT, req.params.id, "customization");
    if (!fs.existsSync(customPath)) fs.mkdirSync(customPath, { recursive: true });
    fs.writeFileSync(path.join(customPath, file), content);
    res.json({ success: true });
  });

  app.get("/api/skills", (req, res) => {
    const skills = db.prepare("SELECT * FROM skills").all();
    res.json(skills);
  });

  app.post("/api/skills", upload.single("file"), async (req, res) => {
    try {
      const { sourceType, githubUrl } = req.body;
      const skillId = "sk_" + Math.random().toString(36).substring(7);
      const skillPath = path.join(SKILLS_ROOT, skillId);

      if (sourceType === "zip" && req.file) {
        const zip = new AdmZip(req.file.path);
        zip.extractAllTo(skillPath, true);
        fs.unlinkSync(req.file.path); // cleanup uploaded zip
      } else if (sourceType === "github" && githubUrl) {
        await execAsync(`git clone ${githubUrl} ${skillPath}`);
      } else {
        return res.status(400).json({ error: "Invalid source type or missing file/url" });
      }

      let name = "Unnamed Skill";
      let description = "No description provided.";
      let skillMdPath = path.join(skillPath, "skill.md");
      
      // Handle case where ZIP extracts into a single root folder
      if (!fs.existsSync(skillMdPath)) {
        const entries = fs.readdirSync(skillPath, { withFileTypes: true });
        if (entries.length === 1 && entries[0].isDirectory()) {
          skillMdPath = path.join(skillPath, entries[0].name, "skill.md");
        }
      }

      if (fs.existsSync(skillMdPath)) {
        const content = fs.readFileSync(skillMdPath, "utf-8");
        const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        if (lines.length > 0) {
          name = lines[0].replace(/^#+\s*/, '');
          description = lines.slice(1).join('\n').trim() || description;
        }
      }

      db.prepare("INSERT INTO skills (id, name, description, source_type, source_path) VALUES (?, ?, ?, ?, ?)").run(
        skillId, name, description, sourceType, skillPath
      );

      res.json({ id: skillId, name, description, sourceType, sourcePath: skillPath });
    } catch (error: any) {
      console.error("Error creating skill:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/chat", async (req, res) => {
    const { messages, workspaceId, agentId } = req.body;
    try {
      const skills = db.prepare(`
        SELECT s.name, s.description FROM skills s
        JOIN agent_skills ask ON s.id = ask.skill_id
        WHERE ask.agent_id = ?
      `).all(agentId) as any[];

      const workspace = db.prepare("SELECT mock_fs FROM workspaces WHERE id = ?").get(workspaceId) as any;
      const mockFs = JSON.parse(workspace?.mock_fs || "[]");

      const { chatWithAgent } = await import("./src/services/geminiService.ts");
      const { text, executedCommands, newMockFs } = await chatWithAgent(messages, workspaceId, skills, mockFs);

      db.prepare("UPDATE workspaces SET mock_fs = ? WHERE id = ?").run(JSON.stringify(newMockFs), workspaceId);

      res.json({ text, executedCommands });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/check-key", (req, res) => {
    res.json({ key: process.env.GEMINI_API_KEY ? "exists" : "missing", value: process.env.GEMINI_API_KEY });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => res.sendFile(path.join(process.cwd(), "dist/index.html")));
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
