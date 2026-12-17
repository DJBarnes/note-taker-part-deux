const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const User = require('mongoose').model('User');

module.exports = function () {
    passport.use(new LocalStrategy(async (username, password, done) => {
        try {
            const user = await User.findOne({ username: String(username).trim() });
            // The same message whether the username or the password is wrong, so the form
            // doesn't reveal which usernames exist.
            if (!user || !(await user.authenticate(password))) {
                return done(null, false, { message: 'Invalid username or password.' });
            }
            return done(null, user);
        } catch (err) {
            return done(err);
        }
    }));
};
