import { MongoBinary } from 'mongodb-memory-server-core';
import { LOCAL_MONGO_VERSION } from '../constants/localMongo.js';

// Runs once before the tests, so parallel test files do not all try to download MongoDB.
console.log('Checking for the test database (the first run downloads about 540 MB)...');
console.log(`Using ${await MongoBinary.getPath({ version: LOCAL_MONGO_VERSION })}`);
