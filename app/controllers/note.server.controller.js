const mongoose = require('mongoose');
const flash = require('../flash');

const Note = mongoose.model('Note');

// Every query below includes user_id: req.user._id, so people can only ever see, change or
// delete their own notes, even if they type another note's id into the address bar.

// Only these fields come from the form; anything else a request sends (such as user_id) is ignored.
const noteFields = (body) => ({
    subject: String(body?.subject ?? ''),
    body: String(body?.body ?? ''),
});

// The current user's note with this id, or null (also for ids that aren't valid ObjectIds).
const findOwnNote = (req) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return Promise.resolve(null);
    }
    return Note.findOne({ _id: req.params.id, user_id: req.user._id });
};

// Turn Mongoose validation errors into messages and the is-invalid classes for the form.
const validationErrors = (err) => {
    const result = { errors: [], subjectClass: '', bodyClass: '' };
    for (const [field, error] of Object.entries(err.errors || {})) {
        result.errors.push(error.message);
        result[field + 'Class'] = 'is-invalid';
    }
    return result;
};

// The data every note page needs, starting with any one-time messages.
const viewData = (req, extra) => ({
    ...flash.take(req),
    subjectClass: '',
    bodyClass: '',
    user: req.user,
    ...extra,
});

// GET / : the signed-in user's notes.
exports.index = async function (req, res) {
    const notes = await Note.find({ user_id: req.user._id }).sort({ updatedAt: -1 });
    res.render('note/index', viewData(req, { notes }));
};

// GET /create : an empty form.
exports.create = function (req, res) {
    res.render('note/create', viewData(req, { note: noteFields({}) }));
};

// POST /store : save a new note.
exports.store = async function (req, res) {
    const fields = noteFields(req.body);

    const count = await Note.countDocuments({ user_id: req.user._id });
    if (count >= Note.MAX_NOTES_PER_USER) {
        return res.render('note/create', viewData(req, {
            note: fields,
            errors: [`You can have at most ${Note.MAX_NOTES_PER_USER} notes in this demo. Delete some first.`],
        }));
    }

    try {
        await Note.create({ ...fields, user_id: req.user._id });
    } catch (err) {
        if (err.name !== 'ValidationError') throw err;
        return res.render('note/create', viewData(req, { note: fields, ...validationErrors(err) }));
    }

    flash.add(req, 'messages', 'Note created.');
    res.redirect('/');
};

// GET /edit/:id : the form for one of the user's notes.
exports.edit = async function (req, res) {
    const note = await findOwnNote(req);
    if (!note) {
        flash.add(req, 'errors', 'That note does not exist.');
        return res.redirect('/');
    }
    res.render('note/edit', viewData(req, { note }));
};

// POST /update/:id : save changes to one of the user's notes.
exports.update = async function (req, res) {
    const note = await findOwnNote(req);
    if (!note) {
        flash.add(req, 'errors', 'That note does not exist.');
        return res.redirect('/');
    }

    Object.assign(note, noteFields(req.body));
    try {
        await note.save();
    } catch (err) {
        if (err.name !== 'ValidationError') throw err;
        return res.render('note/edit', viewData(req, { note, ...validationErrors(err) }));
    }

    flash.add(req, 'messages', 'Note updated.');
    res.redirect('/');
};

// POST /destroy/:id : delete one of the user's notes.
exports.destroy = async function (req, res) {
    const note = await findOwnNote(req);
    if (note) {
        await note.deleteOne();
        flash.add(req, 'messages', 'Note deleted.');
    } else {
        flash.add(req, 'errors', 'That note does not exist.');
    }
    res.redirect('/');
};
