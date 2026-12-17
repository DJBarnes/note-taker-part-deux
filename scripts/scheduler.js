// Runs the demo reset every night at RESET_HOUR (default 3, in the container's TZ).
// The scheduler container in compose.yaml runs this when NIGHTLY_RESET=true.
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const mongoose = require('mongoose');
const { reset } = require('./reset');

const RESET_HOUR = Number(process.env.RESET_HOUR ?? 3);

// Milliseconds until the next RESET_HOUR:00.
function msUntilNextReset() {
    const now = new Date();
    const next = new Date(now);
    next.setHours(RESET_HOUR, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next - now;
}

async function runReset() {
    try {
        await reset();
        console.log(`${new Date().toISOString()} Reset the demo data.`);
    } catch (err) {
        console.error(`${new Date().toISOString()} Reset failed:`, err);
    }
    setTimeout(runReset, msUntilNextReset());
}

(async () => {
    await require('../config/mongoose')();
    const wait = msUntilNextReset();
    console.log(`Next demo reset in ${Math.round(wait / 60000)} minutes (${RESET_HOUR}:00).`);
    setTimeout(runReset, wait);
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
