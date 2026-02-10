const localtunnel = require('localtunnel');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 3000;

async function startTunnel() {
  console.log('\n=================================');
  console.log('🚀 Starting Web Terminal with Tunnel');
  console.log('=================================\n');

  // Start the server
  const server = spawn('node', ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PASSWORD: process.env.PASSWORD || 'admin' },
    stdio: 'inherit'
  });

  // Wait a bit for server to start
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Start tunnel
  console.log('\n🌐 Creating external tunnel...\n');

  const tunnel = await localtunnel({
    port: PORT,
    subdomain: process.env.SUBDOMAIN || undefined // Optional: set custom subdomain
  });

  console.log('=================================');
  console.log('✅ Web Terminal is ONLINE!');
  console.log('=================================');
  console.log(`\n🏠 Local access:   http://localhost:${PORT}`);
  console.log(`🌍 External URL:   ${tunnel.url}`);
  console.log(`\n📱 Use the External URL from your phone!`);
  console.log(`\n🔐 Password: ${process.env.PASSWORD || 'admin'}`);
  console.log('\n=================================\n');

  tunnel.on('close', () => {
    console.log('❌ Tunnel closed');
    server.kill();
    process.exit(1);
  });

  // Handle cleanup
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down...');
    tunnel.close();
    server.kill();
    process.exit(0);
  });
}

startTunnel().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
