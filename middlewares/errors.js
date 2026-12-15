exports.wrap = fn => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

exports.handle = (err, req, res, next) => {
    if (res.headersSent)
        return next(err);

    if (err.code === 11000)
        return res.status(409).json({
            error: 'Username already exists'
        });

    if (
        err.name === 'ValidationError' ||
        err.name === 'CastError' ||
        err.type === 'entity.parse.failed'
    )
        return res.status(400).json({
            error: 'Invalid request data'
        });

    if (err.type === 'entity.too.large')
        return res.status(413).json({
            error: 'Payload too large'
        });

    console.error(err.name);

    res.status(500).json({
        error: 'Internal server error'
    });
};