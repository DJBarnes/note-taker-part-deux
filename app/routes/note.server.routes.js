const notes = require('../controllers/note.server.controller');

// Every notes page needs a signed-in user; everyone else goes to the sign-in page.
const requireUser = (req, res, next) => (req.user ? next() : res.redirect('/signin'));

module.exports = function (app) {
    app.get('/', requireUser, notes.index);
    app.get('/create', requireUser, notes.create);
    app.post('/store', requireUser, notes.store);
    app.get('/edit/:id', requireUser, notes.edit);
    app.post('/update/:id', requireUser, notes.update);
    app.post('/destroy/:id', requireUser, notes.destroy);
};
