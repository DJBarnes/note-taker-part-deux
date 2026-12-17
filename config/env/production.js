// In production both settings must come from the environment (see .env.example).
for (const name of ['SESSION_SECRET', 'MONGODB_URI']) {
    if (!process.env[name]) {
        throw new Error(`Set ${name} for production.`);
    }
}

module.exports = {
    sessionSecret: process.env.SESSION_SECRET,
    db: process.env.MONGODB_URI,
};
