const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const routes = require('./routes');
const { csrfGuard } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
if (env.isProd) app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: (origin, cb) => (!origin || env.clientOrigins.includes(origin) ? cb(null, true) : cb(null, false)),
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', csrfGuard, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
