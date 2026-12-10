'use strict';
/**
 * cPanel / Phusion Passenger entry point.
 *
 * In cPanel "Setup Node.js App": application root = this folder,
 * startup file = app.js, Application URL = dzoverly.online with path
 * "widget" (bridge at https://dzoverly.online/widget, main domain's
 * SSL, no subdomain). Passenger sets PORT to a unix socket path;
 * index.js detects the non-numeric PORT and listens on that socket.
 * HTTPS is terminated by cPanel/Apache in front of Passenger.
 * Set env vars (BASE_PATH=/widget, TRUST_PROXY=1, ALLOWED_ORIGINS,
 * limits, optional TIKTOK_SIGN_API_KEY) in the cPanel app environment
 * — never in code. See ../docs/BRIDGE-DEPLOY-AR.md.
 */
// Writable app-local temp dir (EEXIST-safe) before anything starts.
require('./lib/ensureTmpDir').ensureTmpDir(__dirname);
require('./index.js').start();
