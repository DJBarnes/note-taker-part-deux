const config = require('./config');
const mongoose = require('mongoose');

// Register the models, then connect. Returns once the connection is open.
module.exports = async function () {
    require('../app/models/user.server.model');
    require('../app/models/note.server.model');
    await mongoose.connect(config.db);
    return mongoose.connection;
};
