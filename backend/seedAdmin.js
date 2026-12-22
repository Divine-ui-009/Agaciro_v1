const User = require('./models/User');

async function seedAdmin() {
  const email = (process.env.SUPERADMIN_EMAIL || 'kwizeraolivier2006@gmail.com').trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;
  let admin = await User.findOne({ email });

  if (!admin && !password) {
    console.warn('Super admin was not seeded. Set SUPERADMIN_PASSWORD to create the configured super admin.');
    return;
  }

  if (!admin) {
    admin = new User({
      userName: 'Olivier', email,
      phone: process.env.SUPERADMIN_PHONE || '+250790096244',
      password
    });
  }

  const changed = admin.role !== 'admin' || !admin.isSuperAdmin || !admin.isVerified || admin.staffStatus !== 'active';
  admin.role = 'admin';
  admin.isSuperAdmin = true;
  admin.isVerified = true;
  admin.staffStatus = 'active';
  if (changed || admin.isNew) await admin.save();
  console.log('Configured super admin is ready.');
}

module.exports = seedAdmin;
