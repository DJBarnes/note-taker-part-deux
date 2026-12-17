// One-time messages: stored in the session by one request (usually before a redirect)
// and shown, then cleared, by the next page that renders.
exports.add = function (req, type, text) {
    req.session.flash = req.session.flash || { messages: [], errors: [] };
    req.session.flash[type].push(text);
};

exports.take = function (req) {
    const flash = req.session.flash || { messages: [], errors: [] };
    delete req.session.flash;
    return flash;
};
