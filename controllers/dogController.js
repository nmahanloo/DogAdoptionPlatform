const Dog = require('../models/Dog');

const validId = id => /^[a-f0-9]{24}$/i.test(id);

const validText = (v, max) =>
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.trim().length <= max;

exports.register = async (req, res) => {
    const { name, description } = req.body || {};

    if (!validText(name, 100) || !validText(description, 1000))
        return res.status(400).json({
            error: 'Valid name and description required'
        });

    res.status(201).json(await Dog.create({
        name,
        description,
        owner: req.user.id
    }));
};

exports.adopt = async (req, res) => {
    const { id } = req.params;
    const { thankYouMessage } = req.body || {};

    if (!validId(id) || !validText(thankYouMessage, 1000))
        return res.status(400).json({
            error: 'Valid dog ID and thank-you message required'
        });

    const dog = await Dog.findOneAndUpdate(
        {
            _id: id,
            owner: { $ne: req.user.id },
            status: 'available'
        },
        {
            $set: {
                status: 'adopted',
                adoptedBy: req.user.id,
                thankYouMessage: thankYouMessage.trim(),
                adoptedAt: new Date()
            }
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (dog)
        return res.json(dog);

    const existing = await Dog.findById(id);

    if (!existing)
        return res.status(404).json({
            error: 'Dog not found'
        });

    if (existing.owner.equals(req.user._id))
        return res.status(403).json({
            error: 'Cannot adopt your own dog'
        });

    res.status(409).json({
        error: 'Dog already adopted'
    });
};

exports.remove = async (req, res) => {
    const { id } = req.params;

    if (!validId(id))
        return res.status(400).json({
            error: 'Invalid dog ID'
        });

    const dog = await Dog.findOneAndDelete({
        _id: id,
        owner: req.user.id,
        status: 'available'
    });

    if (dog)
        return res.status(204).end();

    const existing = await Dog.findById(id);

    if (!existing)
        return res.status(404).json({
            error: 'Dog not found'
        });

    if (!existing.owner.equals(req.user._id))
        return res.status(403).json({
            error: 'Not the owner'
        });

    res.status(409).json({
        error: 'Cannot remove an adopted dog'
    });
};

async function list(req, res, adopted) {
    const { page = '1', limit = '10', status } = req.query;

    if (
        typeof page !== 'string' ||
        typeof limit !== 'string' ||
        !/^\d+$/.test(page) ||
        !/^\d+$/.test(limit) ||
        !Number.isSafeInteger(+page) ||
        +page < 1 ||
        +page > 100000 ||
        +limit < 1 ||
        +limit > 100
    )
        return res.status(400).json({
            error: 'Invalid pagination'
        });

    const filter = adopted
        ? { adoptedBy: req.user.id, status: 'adopted' }
        : { owner: req.user.id };

    if (!adopted && status !== undefined) {
        if (!['available', 'adopted'].includes(status))
            return res.status(400).json({
                error: 'Invalid status'
            });

        filter.status = status;
    }

    const [dogs, total] = await Promise.all([
        Dog.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((+page - 1) * +limit)
            .limit(+limit),
        Dog.countDocuments(filter)
    ]);

    res.json({
        dogs,
        page: +page,
        limit: +limit,
        total,
        totalPages: Math.ceil(total / +limit)
    });
}

exports.registered = (req, res) => list(req, res, false);

exports.adopted = (req, res) => list(req, res, true);