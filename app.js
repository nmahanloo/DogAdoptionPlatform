const dns = require('node:dns');

dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const connectDB = require('./db');

const app = express();

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '32kb' }));

app.get('/', (req, res) => {
    res.status(200).json({
        message: 'Welcome to the Dog Adoption Platform API',
        version: '1.0.0',
        status: 'running'
    });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/dogs', require('./routes/dogRoutes'));

app.use((req, res) => res.status(404).json({
    error: 'Route not found'
}));

app.use(require('./middlewares/errors').handle);

if (require.main === module) {
    (async () => {
        if (
            !process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32 ||
            process.env.JWT_SECRET === 'replace_with_a_long_random_secret'
        ) {
            throw new Error('Configure a strong JWT secret');
        }

        await connectDB();
        await require('./models/User').init();

        app.listen(process.env.PORT || 3000, () => {
            console.log('API running');
        });
    })().catch(err => {
        console.error('Startup failed:', err.name);
        console.error('Error message:', err.message);
        process.exit(1);
    });
}

module.exports = app;
