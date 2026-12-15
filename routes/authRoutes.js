const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/authController');
const { wrap } = require('../middlewares/errors');

router.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: 'Too many requests'
    }
}));

router.post('/register', wrap(c.register));
router.post('/login', wrap(c.login));

module.exports = router;