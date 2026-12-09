'use strict';
/**
 * cPanel / Phusion Passenger entry point.
 *
 * In cPanel "Setup Node.js App": application root = this folder
 * (local-bridge), startup file = app.js. Passenger sets PORT to a unix
 * socket path; index.js detects the non-numeric PORT and listens on that
 * socket. HTTPS is terminated by cPanel/Apache in front of Passenger.
 * Set env vars (ALLOWED_ORIGINS, TRUST_PROXY=1, limits, optional
 * TIKTOK_SIGN_API_KEY) in the cPanel app environment — never in code.
 */
require('./index.js').start();
