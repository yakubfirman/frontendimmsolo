const fs = require('fs');
const path = require('path');

const standaloneDir = path.join(__dirname, '.next', 'standalone');
const standaloneServer = path.join(standaloneDir, 'server.js');

if (!fs.existsSync(standaloneServer)) {
  throw new Error('Next.js standalone build not found. Run npm run build first.');
}

process.env.NODE_ENV = process.env.NODE_ENV || 'production';
process.env.HOSTNAME = process.env.HOSTNAME || '127.0.0.1';
process.env.PORT = process.env.PORT || '3000';

process.chdir(standaloneDir);
require(standaloneServer);
