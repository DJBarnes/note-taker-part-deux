const mongoose = require('mongoose');
const passport = require('passport');
const flash = require('../flash');

const User = mongoose.model('User');

// A friendly message for a failed sign-up.
const signupErrors = (err) => {
    if (err.code === 11000) {
        return ['That username is taken. Please choose another.'];
    }
    if (err.name === 'ValidationError') {
        return Object.values(err.errors).map((e) => e.message);
    }
    throw err;
};

// The fields the sign-up form shows again after an error (never the password).
const signupFields = (body) => ({
    username: String(body?.username ?? ''),
    email: String(body?.email ?? ''),
    firstName: String(body?.firstName ?? ''),
    lastName: String(body?.lastName ?? ''),
});

exports.renderSignin = function (req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/signin', { ...flash.take(req), username: '' });
};

exports.renderSignup = function (req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/signup', { ...flash.take(req), fields: signupFields({}) });
};

// POST /signin : check the username and password with Passport.
exports.signin = function (req, res, next) {
    passport.authenticate('local', (err, user, info) => {
        if (err) return next(err);
        if (!user) {
            return res.status(401).render('auth/signin', {
                messages: [],
                errors: [info?.message || 'Invalid username or password.'],
                username: String(req.body?.username ?? ''),
            });
        }
        // Passport 0.7 starts a new session on login, so an old session id can't be reused.
        req.login(user, (loginErr) => (loginErr ? next(loginErr) : res.redirect('/')));
    })(req, res, next);
};

// POST /signup : create the account and sign in.
exports.signup = async function (req, res, next) {
    if (req.user) return res.redirect('/');

    const fields = signupFields(req.body);
    const user = new User({ ...fields, password: String(req.body?.password ?? '') });
    try {
        await user.save();
    } catch (err) {
        return res.status(400).render('auth/signup', { messages: [], errors: signupErrors(err), fields });
    }
    req.login(user, (err) => (err ? next(err) : res.redirect('/')));
};

// POST /signout
exports.signout = function (req, res, next) {
    req.logout((err) => (err ? next(err) : res.redirect('/signin')));
};
