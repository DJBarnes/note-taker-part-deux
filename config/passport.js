const passport = require('passport');
const mongoose = require('mongoose');

module.exports = function () {
    const User = mongoose.model('User');

    // The session stores only the user's id; each request loads the user (without the password hash).
    passport.serializeUser((user, done) => done(null, user.id));

    passport.deserializeUser(async (id, done) => {
        try {
            const user = await User.findById(id).select('-password -salt');
            done(null, user || false);
        } catch (err) {
            done(err);
        }
    });

    require('./strategies/local.js')();
};
