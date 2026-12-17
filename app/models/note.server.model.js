const mongoose = require('mongoose');

// Limits for the public demo, so one account can't fill the database.
const MAX_NOTES_PER_USER = 100;

const NoteSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    subject: {
        type: String,
        trim: true,
        required: [true, 'Subject is required.'],
        maxlength: [200, 'Subject must be at most 200 characters.'],
    },
    body: {
        type: String,
        required: [true, 'Body is required.'],
        maxlength: [10000, 'Body must be at most 10,000 characters.'],
    },
}, { timestamps: true });

NoteSchema.statics.MAX_NOTES_PER_USER = MAX_NOTES_PER_USER;

mongoose.model('Note', NoteSchema);
