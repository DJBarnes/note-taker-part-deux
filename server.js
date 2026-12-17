process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const connectDatabase = require('./config/mongoose');
const createApp = require('./config/express');
const setUpPassport = require('./config/passport');
const { ensureDemoUser } = require('./scripts/reset');

const port = Number(process.env.PORT) || 3000;

async function main() {
    await connectDatabase();
    setUpPassport();
    // A fresh database gets the demo user and its sample notes.
    await ensureDemoUser();
    createApp().listen(port, () => {
        console.log(`Server running at http://localhost:${port}/`);
    });
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
