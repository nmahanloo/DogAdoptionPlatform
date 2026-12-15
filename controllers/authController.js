const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
    const { username, password } = req.body || {};

    if (
        typeof username !== 'string' ||
        !/^[a-zA-Z0-9_]{3,50}$/.test(username.trim()) ||
        typeof password !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
    )
        return res.status(400).json({
            error: 'Username must contain 3–50 letters, digits or underscores; password must be at least 8 characters and at most 72 bytes'
        });

    const user = await User.create({
        username: username.trim().toLowerCase(),
        password: await bcrypt.hash(password, 12)
    });

    res.status(201).json({
        id: user.id,
        username: user.username
    });
};

exports.login = async (req, res) => {
    const { username, password } = req.body || {};

    if (
        typeof username !== 'string' ||
        typeof password !== 'string' ||
        Buffer.byteLength(password) > 72
    )
        return res.status(400).json({
            error: 'Valid credentials required'
        });

    const user = await User.findOne({
        username: username.trim().toLowerCase()
    }).select('+password');

    if (!user || !(await bcrypt.compare(password, user.password)))
        return res.status(401).json({
            error: 'Invalid credentials'
        });

    const token = jwt.sign({}, process.env.JWT_SECRET, {
        subject: user.id,
        expiresIn: '24h',
        algorithm: 'HS256'
    });

    res.json({
        token,
        expiresIn: 86400
    });
};