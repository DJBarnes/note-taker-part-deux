const mongoose = require('mongoose');
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const pbkdf2 = promisify(crypto.pbkdf2);

// PBKDF2-HMAC-SHA512 with OWASP's recommended iteration count. The async version keeps
// the server responsive while a password is hashed.
const ITERATIONS = 210000;
const KEY_LENGTH = 64;
const DIGEST = 'sha512';

const UserSchema = new mongoose.Schema({
    firstName: { type: String, trim: true, maxlength: [100, 'First name is too long.'] },
    lastName: { type: String, trim: true, maxlength: [100, 'Last name is too long.'] },
    // Optional: the app never sends email, so the demo doesn't need anyone's address.
    email: {
        type: String,
        trim: true,
        maxlength: [200, 'Email address is too long.'],
        match: [/^$|.+@.+\..+/, 'Please enter a valid email address, or leave it empty.'],
    },
    username: {
        type: String,
        unique: true,
        required: [true, 'Username is required.'],
        trim: true,
        minlength: [3, 'Username must be at least 3 characters.'],
        maxlength: [50, 'Username must be at most 50 characters.'],
        match: [/^[A-Za-z0-9_.-]+$/, 'Username may only use letters, numbers, dots, dashes and underscores.'],
    },
    password: {
        type: String,
        required: [true, 'Password is required.'],
        validate: [(password) => password.length >= 8 && password.length <= 200,
            'Password must be at least 8 characters.'],
    },
    salt: String,
}, { timestamps: true });

UserSchema.virtual('fullName').get(function () {
    return [this.firstName, this.lastName].filter(Boolean).join(' ');
});

// Hash the password when it is set or changed (validation has already checked its length).
UserSchema.pre('save', async function () {
    if (this.isModified('password')) {
        this.salt = crypto.randomBytes(16).toString('base64');
        this.password = await this.hashPassword(this.password);
    }
});

UserSchema.methods.hashPassword = async function (password) {
    const key = await pbkdf2(String(password), this.salt, ITERATIONS, KEY_LENGTH, DIGEST);
    return key.toString('base64');
};

UserSchema.methods.authenticate = async function (password) {
    const attempt = Buffer.from(await this.hashPassword(password));
    const stored = Buffer.from(this.password || '');
    return attempt.length === stored.length && crypto.timingSafeEqual(attempt, stored);
};

mongoose.model('User', UserSchema);
