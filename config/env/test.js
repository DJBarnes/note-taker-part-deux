module.exports = {
    sessionSecret: 'testSessionSecret',
    db: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/notetaker-test',
};
