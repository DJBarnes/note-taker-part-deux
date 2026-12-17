const { rateLimit } = require('express-rate-limit');
const users = require('../controllers/user.server.controller');

// Slow down scripts guessing passwords or creating accounts: per IP address, per 15 minutes.
const limit = (max) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: 'Too many attempts. Please wait a few minutes and try again.',
});

module.exports = function (app) {
    app.get('/signin', users.renderSignin);
    app.post('/signin', limit(20), users.signin);
    app.get('/signup', users.renderSignup);
    app.post('/signup', limit(5), users.signup);
    app.post('/signout', users.signout);
};
