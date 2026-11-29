const localtunnel = require('localtunnel');
let tunnelInstance = null;

async function start() {
  try {
    tunnelInstance = await localtunnel({ port: 3001, subdomain: 'barraca-solar-costa-sp' });
    console.log('TUNNEL_ONLINE:' + tunnelInstance.url);
    tunnelInstance.on('close', () => {
      console.log('Tunnel closed, reconnecting in 5s...');
      setTimeout(start, 5000);
    });
    tunnelInstance.on('error', err => {
      console.error('Tunnel error:', err.message);
      setTimeout(start, 5000);
    });
  } catch (err) {
    console.error('Failed to start tunnel:', err.message);
    setTimeout(start, 5000);
  }
}

start();

// Manter processo vivo indefinidamente
setInterval(() => {}, 1000 * 60 * 60);
