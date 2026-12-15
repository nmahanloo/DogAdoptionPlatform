const router = require('express').Router();
const c = require('../controllers/dogController');
const auth = require('../middlewares/auth');
const { wrap } = require('../middlewares/errors');

router.use(auth);

router.post('/', wrap(c.register));
router.get('/registered', wrap(c.registered));
router.get('/adopted', wrap(c.adopted));
router.patch('/:id/adopt', wrap(c.adopt));
router.delete('/:id', wrap(c.remove));

module.exports = router;