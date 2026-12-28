const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

let gridfsBucket;

const initGridFS = (connection) => {
  gridfsBucket = new GridFSBucket(connection.db, {
    bucketName: 'syllabi'
  });
  return gridfsBucket;
};

const getGridFSBucket = () => {
  if (!gridfsBucket) {
    throw new Error('GridFS not initialized. Call initGridFS first.');
  }
  return gridfsBucket;
};

module.exports = { initGridFS, getGridFSBucket };
