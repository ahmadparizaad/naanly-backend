const admin = require('firebase-admin');
const path = require('path');

// Use path.resolve to ensure proper file path regardless of where the app is started from
const serviceAccountPath = path.resolve(__dirname, '../naanly-firebase-adminsdk-fbsvc-846b92587b.json');
const serviceAccount = require(serviceAccountPath);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`

});

const db = admin.database();
const messaging = admin.messaging();

module.exports = { 
  admin,
  db,
  messaging
};
