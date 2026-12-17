const config = require('./config');
const express = require('express');
const morgan = require('morgan');
const compress = require('compression');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const mongoose = require('mongoose');
const passport = require('passport');

module.exports = function () {
    const app = express();

    if (process.env.NODE_ENV === 'development') {
        app.use(morgan('dev'));
    } else if (process.env.NODE_ENV === 'production') {
        app.use(morgan('combined'));
        app.use(compress());
        // Behind nginx, which adds HTTPS: trust its X-Forwarded-* headers so secure cookies work.
        app.set('trust proxy', 1);
    }

    app.disable('x-powered-by');
    app.use(express.static('./public'));

    // Read submitted form fields into req.body.
    app.use(express.urlencoded({ extended: false, limit: '32kb' }));

    // Sessions are kept in MongoDB, so logins survive a restart of the app.
    app.use(session({
        name: 'notetaker.sid',
        secret: config.sessionSecret,
        resave: false,
        saveUninitialized: false,
        store: MongoStore.create({ client: mongoose.connection.getClient(), ttl: 24 * 60 * 60 }),
        cookie: {
            httpOnly: true,
            // Not sent with requests from other sites, which blocks cross-site form posts.
            sameSite: 'lax',
            // HTTPS-only when the request came in over HTTPS (nginx says so in X-Forwarded-Proto).
            secure: 'auto',
            maxAge: 24 * 60 * 60 * 1000,
        },
    }));

    app.use(passport.initialize());
    app.use(passport.session());

    app.set('views', './app/views');
    app.set('view engine', 'ejs');

    // For the Docker health check.
    app.get('/healthz', (req, res) => res.type('text').send('ok'));

    require('../app/routes/user.server.routes.js')(app);
    require('../app/routes/note.server.routes.js')(app);

    // Anything else: back to the notes list (which sends signed-out visitors to sign in).
    app.use((req, res) => res.redirect('/'));

    return app;
};
