const express = require('express');
const session = require('express-session');
const http = require('http');
const socketIo = require('socket.io');
const pty = require('node-pty');
const path = require('path');
const os = require('os');
const fs = require('fs');

const app = express();
const server = http.createServer(app);

// Terminal sessions storage (pty processes)
const terminalSessions = new Map();

// Session storage for Socket.IO access
const sessionData = new Map();

const io = socketIo(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.PASSWORD || 'admin';

const SESSIONS_DIR = path.join(__dirname, '.terminal-sessions');

// Working directory - same as where you run claude locally
const WORKING_DIR = process.env.WORKING_DIR || 'E:\\实例';

// Ensure sessions directory exists
if (!fs.existsSync(SESSIONS_DIR)) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// Custom session store that syncs with our Map
class SyncStore extends session.Store {
  constructor() {
    super();
  }

  get(sid, callback) {
    callback(null, sessionData.get(sid));
  }

  set(sid, session, callback) {
    sessionData.set(sid, session);
    callback(null);
  }

  destroy(sid, callback) {
    sessionData.delete(sid);
    callback(null);
  }
}

const sessionMiddleware = session({
  secret: 'web-terminal-secret-' + Date.now(),
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 24 * 60 * 60 * 1000 },
  store: new SyncStore()
});

app.use(sessionMiddleware);
app.use(express.json());
app.use(express.static('public'));

// Login page
app.get('/', (req, res) => {
  if (req.session.authenticated) {
    res.sendFile(path.join(__dirname, 'public', 'terminal.html'));
  } else {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
  }
});

// Login API
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === PASSWORD) {
    req.session.authenticated = true;
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

// Check auth status
app.get('/api/auth', (req, res) => {
  res.json({ authenticated: !!req.session.authenticated });
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Save session state to disk
function saveSessionState(sessionId) {
  try {
    const statePath = path.join(SESSIONS_DIR, `${sessionId}.json`);
    fs.writeFileSync(statePath, JSON.stringify({
      sessionId,
      lastActivity: Date.now()
    }));
  } catch (err) {
    console.error('Error saving session state:', err);
  }
}

// Load or create terminal session
function getOrCreateTerminal(sessionId) {
  if (terminalSessions.has(sessionId)) {
    const existing = terminalSessions.get(sessionId);
    // Check if terminal is still alive
    try {
      existing.write('\r\n');
      console.log(`Reusing existing terminal for session: ${sessionId}`);
      return existing;
    } catch (e) {
      console.log(`Existing terminal dead, creating new one: ${sessionId}`);
      terminalSessions.delete(sessionId);
    }
  }

  // Create new terminal
  let shell = process.platform === 'win32' ? 'powershell.exe' : 'bash';
  const gitBashPath = 'D:\\Program Files\\Git\\bin\\bash.exe';

  // Use git-bash on Windows for Claude Code compatibility
  if (process.platform === 'win32' && fs.existsSync(gitBashPath)) {
    shell = gitBashPath;
  }

  console.log(`Creating new terminal for session: ${sessionId} with shell: ${shell}`);

  // Set environment variables for Claude Code
  const terminalEnv = {
    ...process.env,
    CLAUDE_CODE_GIT_BASH_PATH: gitBashPath,
    HOME: process.env.USERPROFILE || process.env.HOME,
    USERPROFILE: process.env.USERPROFILE,
    APPDATA: process.env.APPDATA,
    LOCALAPPDATA: process.env.LOCALAPPDATA,
    // Ensure same project path
    PWD: WORKING_DIR
  };

  try {
    const ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-color',
      cols: 80,
      rows: 30,
      cwd: WORKING_DIR,
      env: terminalEnv
    });

    // Save session reference
    terminalSessions.set(sessionId, ptyProcess);
    saveSessionState(sessionId);

    // Cleanup on exit
    ptyProcess.on('exit', () => {
      console.log(`Terminal exited for session: ${sessionId}`);
      terminalSessions.delete(sessionId);
      try {
        fs.unlinkSync(path.join(SESSIONS_DIR, `${sessionId}.json`));
      } catch (e) {}
    });

    return ptyProcess;
  } catch (err) {
    console.error(`Failed to create PTY: ${err.message}`);
    throw err;
  }
}

// Socket.IO middleware for session
io.use((socket, next) => {
  sessionMiddleware(socket.request, {}, next);
});

io.use((socket, next) => {
  const session = socket.request.session;
  if (session && session.authenticated) {
    next();
  } else {
    next(new Error('unauthorized'));
  }
});

io.on('connection', (socket) => {
  const sessionID = socket.handshake.auth.sessionID || socket.id;
  console.log(`Client connected: ${sessionID}`);

  // Get or create terminal for this session
  const terminal = getOrCreateTerminal(sessionID);

  // Send terminal output to client
  terminal.on('data', (data) => {
    socket.emit('output', data);
  });

  // Handle client input
  socket.on('input', (data) => {
    terminal.write(data);
  });

  // Handle resize
  socket.on('resize', (cols, rows) => {
    try {
      terminal.resize(cols, rows);
    } catch (e) {
      console.error('Resize error:', e.message);
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${sessionID}`);
    // Keep terminal alive for reconnection
  });

  // Send welcome message
  socket.emit('output', '\r\n\x1b[32m=== Web Terminal Connected ===\x1b[0m\r\n');
  socket.emit('output', `\r\nSession: ${sessionID}\r\n`);
  socket.emit('output', `Type commands and press Enter to execute.\r\n\r\n`);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n=================================`);
  console.log(`Web Terminal is running!`);
  console.log(`=================================`);
  console.log(`Local access: http://localhost:${PORT}`);

  // Get local IP addresses
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }

  if (addresses.length > 0) {
    console.log(`\nNetwork access (use these URLs from other devices):`);
    addresses.forEach(addr => {
      console.log(`  http://${addr}:${PORT}`);
    });
  }

  console.log(`\nPassword: ${PASSWORD}`);
  console.log(`Press Ctrl+C to stop the server`);
  console.log(`=================================\n`);
});
