// Settings for the current environment (NODE_ENV): config/env/development.js, test.js or production.js.
module.exports = require('./env/' + process.env.NODE_ENV + '.js');
