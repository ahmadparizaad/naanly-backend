const admin = require('firebase-admin');
const serviceAccount = require('../naanly-firebase-adminsdk-fbsvc-846b92587b.json'); // Make sure this path is correct and secure!

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});
