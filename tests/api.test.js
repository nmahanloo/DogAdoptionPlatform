const mongoose = require('mongoose');
const request = require('supertest');
const { expect } = require('chai');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const app = require('../app');
const User = require('../models/User');

describe('Dog adoption API', function () {
    let owner, adopter, other, id;

    const dbName = 'dog_adoption_test_' + crypto.randomBytes(8).toString('hex');

    const auth = token => ({
        Authorization: `Bearer ${token}`
    });

    async function account(username) {
        const credentials = {
            username,
            password: 'password123'
        };

        await request(app)
            .post('/api/auth/register')
            .send(credentials)
            .expect(201);

        return (await request(app)
            .post('/api/auth/login')
            .send(credentials)
            .expect(200)).body.token;
    }

    before(async () => {
        if (!process.env.TEST_MONGODB_URI)
            throw new Error('Set TEST_MONGODB_URI to a test MongoDB server');

        process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');

        await mongoose.connect(process.env.TEST_MONGODB_URI, {
            dbName
        });

        await User.init();

        owner = await account('owner');
        adopter = await account('adopter');
        other = await account('other');
    });

    after(async () => {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === dbName
        )
            await mongoose.connection.dropDatabase();

        await mongoose.disconnect();
    });

    it('hashes passwords and issues 24-hour tokens', async () => {
        const user = await User.findOne({
            username: 'owner'
        }).select('+password');

        expect(user.password).not.to.equal('password123');

        const payload = jwt.decode(owner);

        expect(payload.exp - payload.iat).to.equal(86400);
    });

    it('rejects duplicate usernames and invalid login', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({
                username: 'owner',
                password: 'password123'
            })
            .expect(409);

        await request(app)
            .post('/api/auth/login')
            .send({
                username: 'owner',
                password: 'wrong'
            })
            .expect(401);
    });

    it('rejects missing and expired tokens', async () => {
        await request(app)
            .get('/api/dogs/registered')
            .expect(401);

        const expired = jwt.sign({}, process.env.JWT_SECRET, {
            expiresIn: -1
        });

        await request(app)
            .get('/api/dogs/registered')
            .set(auth(expired))
            .expect(401);
    });

    it('registers dogs and validates payloads', async () => {
        await request(app)
            .post('/api/dogs')
            .set(auth(owner))
            .send({
                name: ''
            })
            .expect(400);

        id = (await request(app)
            .post('/api/dogs')
            .set(auth(owner))
            .send({
                name: 'Buddy',
                description: 'Friendly dog'
            })
            .expect(201)).body._id;
    });

    it('filters and paginates registered dogs', async () => {
        const r = await request(app)
            .get('/api/dogs/registered?status=available&page=1&limit=1')
            .set(auth(owner))
            .expect(200);

        expect(r.body.dogs).to.have.length(1);

        await request(app)
            .get('/api/dogs/registered?page=0')
            .set(auth(owner))
            .expect(400);
    });

    it('rejects self adoption and non-owner removal', async () => {
        await request(app)
            .patch(`/api/dogs/${id}/adopt`)
            .set(auth(owner))
            .send({
                thankYouMessage: 'Thanks'
            })
            .expect(403);

        await request(app)
            .delete(`/api/dogs/${id}`)
            .set(auth(other))
            .expect(403);
    });

    it('allows exactly one concurrent adoption', async () => {
        const results = await Promise.all(
            [adopter, other].map(token =>
                request(app)
                    .patch(`/api/dogs/${id}/adopt`)
                    .set(auth(token))
                    .send({
                        thankYouMessage: 'Thank you!'
                    })
            )
        );

        expect(results.map(r => r.status).sort()).to.deep.equal([200, 409]);

        const winner = results[0].status === 200 ? adopter : other;

        const r = await request(app)
            .get('/api/dogs/adopted?page=1&limit=1')
            .set(auth(winner))
            .expect(200);

        expect(r.body.dogs[0]._id).to.equal(id);

        await request(app)
            .delete(`/api/dogs/${id}`)
            .set(auth(owner))
            .expect(409);
    });

    it('allows owner to delete available dogs and handles missing IDs', async () => {
        const r = await request(app)
            .post('/api/dogs')
            .set(auth(owner))
            .send({
                name: 'Max',
                description: 'Playful'
            })
            .expect(201);

        await request(app)
            .delete(`/api/dogs/${r.body._id}`)
            .set(auth(owner))
            .expect(204);

        await request(app)
            .delete(`/api/dogs/${r.body._id}`)
            .set(auth(owner))
            .expect(404);

        await request(app)
            .delete('/api/dogs/invalid')
            .set(auth(owner))
            .expect(400);
    });
});