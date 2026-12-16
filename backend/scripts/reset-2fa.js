// Turns two-step sign-in off for one account, for someone who lost their phone and recovery codes.
// Run on the server from the backend folder:  node scripts/reset-2fa.js person@company.com
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const { disable } = require('../src/services/twoFactor');

(async () => {
    const email = String(process.argv[2] || '').toLowerCase().trim();
    if (!email) throw new Error('Give the email address of the account');
    await mongoose.connect(process.env.MONGODB_URI);
    const user = await User.findOne({ email });
    if (!user) throw new Error('No account with that email');
    await disable(user._id);
    console.log(`Two-step sign-in is now off for ${email}.`);
})()
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
