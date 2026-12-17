// Demo data. "npm run reset" (or: docker compose exec app npm run reset) erases every account,
// note and session, then creates the demo user and its sample notes again.
const mongoose = require('mongoose');

const DEMO_USERNAME = process.env.DEMO_USERNAME || 'demo';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'password';

const SAMPLE_NOTES = [
    { subject: 'Welcome to Note Taker', body: 'Click a note to edit or delete it, or use + to add a new one.\n\nThis is a demo: every night all accounts and notes are erased and these sample notes come back.' },
    { subject: 'Shopping list', body: 'Milk\nEggs\nBread\nCoffee' },
    { subject: 'Ideas for the next project', body: 'Add search.\nAdd tags to notes.\nShare a note with another user.' },
];

async function createDemoUser() {
    const User = mongoose.model('User');
    const Note = mongoose.model('Note');
    const user = await User.create({ username: DEMO_USERNAME, password: DEMO_PASSWORD, firstName: 'Demo', lastName: 'User' });
    await Note.insertMany(SAMPLE_NOTES.map((note) => ({ ...note, user_id: user._id })));
    return user;
}

// On startup: create the demo user if it's missing (a fresh database).
exports.ensureDemoUser = async function () {
    if (!(await mongoose.model('User').exists({ username: DEMO_USERNAME }))) {
        await createDemoUser();
        console.log(`Created the demo user "${DEMO_USERNAME}".`);
    }
};

// Erase everything and start again with the demo user.
exports.reset = async function () {
    await mongoose.model('Note').deleteMany({});
    await mongoose.model('User').deleteMany({});
    // Sign everyone out (connect-mongo keeps sessions in this collection).
    await mongoose.connection.db.collection('sessions').deleteMany({});
    await createDemoUser();
};

if (require.main === module) {
    process.env.NODE_ENV = process.env.NODE_ENV || 'development';
    (async () => {
        await require('../config/mongoose')();
        await exports.reset();
        console.log(`${new Date().toISOString()} Reset the demo data.`);
        await mongoose.disconnect();
    })().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
