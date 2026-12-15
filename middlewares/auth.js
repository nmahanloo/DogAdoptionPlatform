const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');

    if (!match)
        return res.status(401).json({
            error: 'Bearer token required'
        });

    let payload;

    try {
        payload = jwt.verify(match[1], process.env.JWT_SECRET, {
            algorithms: ['HS256']
        });
    } catch {
        return res.status(401).json({
            error: 'Invalid or expired token'
        });
    }

    try {
        const user = await User.findById(payload.sub);

        if (!user)
            return res.status(401).json({
                error: 'User not found'
            });

        req.user = user;
        next();
    } catch (err) {
        next(err);
    }
};