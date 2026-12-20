
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDb } = require('../config/db');
const Company = require('../models/Company');
const User = require('../models/User');
const Task = require('../models/Task');
const TaskActivity = require('../models/TaskActivity');
const { checkChar } = require('../utils/gstin');

async function seed() {
  if (env.isProd && !env.allowSeed) {
    throw new Error('Refusing to seed in production.');
  }

  await connectDb();

  const base = '29ABCDE1234F1Z';
  const gstin = base + checkChar(base);

  const demoEmails = [
    'admin@demo.test',
    'manager@demo.test',
    'lead@demo.test',
    'employee@demo.test',
    'employee2@demo.test',
  ];

  const oldCompanies = await Company.find({
    $or: [
      { gstin },
      { 'gstVerification.source': /seed-script/ },
    ],
  }).select('_id');

  const oldCompanyIds = oldCompanies.map((c) => c._id);

  await TaskActivity.deleteMany({ companyId: { $in: oldCompanyIds } });
  await Task.deleteMany({ companyId: { $in: oldCompanyIds } });

  await User.deleteMany({
    $or: [
      { companyId: { $in: oldCompanyIds } },
      { email: { $in: demoEmails } },
    ],
  });

  await Company.deleteMany({ _id: { $in: oldCompanyIds } });

  const company = await Company.create({
    gstin,
    legalName: 'DEMO COMPANY PRIVATE LIMITED (seed data)',
    tradeName: 'Demo Co',
    address: 'Demo Street, Bengaluru, Karnataka',
    gstStatus: 'Not verified',
    registrationDate: '',
    constitution: 'Private Limited Company',
    gstVerification: {
      verified: false,
      source: 'seed-script (demo data - NOT a GST portal lookup)',
      lookedUpAt: new Date(),
    },
  });

  const pw = await bcrypt.hash('Demo@12345', 12);

  const mk = (name, email, role, managerId, department) =>
    User.create({
      companyId: company._id,
      name,
      email,
      role,
      managerId,
      department,
      passwordHash: pw,
      status: 'active',
    });

  const admin = await mk(
    'Asha Admin',
    'admin@demo.test',
    'admin',
    null,
    'Management'
  );

  const manager = await mk(
    'Manoj Manager',
    'manager@demo.test',
    'manager',
    admin._id,
    'Operations'
  );

  const lead = await mk(
    'Tara TeamLead',
    'lead@demo.test',
    'team_lead',
    manager._id,
    'Operations'
  );

  const emp1 = await mk(
    'Eshan Employee',
    'employee@demo.test',
    'employee',
    lead._id,
    'Operations'
  );

  const emp2 = await mk(
    'Esha Employee',
    'employee2@demo.test',
    'employee',
    lead._id,
    'Operations'
  );

  company.ownerId = admin._id;
  await company.save();

  const day = 86400000;

  const createTask = (title, creator, assignee, status, priority, offsetDays) =>
    Task.create({
      companyId: company._id,
      title,
      creatorId: creator._id,
      assigneeId: assignee._id,
      status,
      priority,
      dueDate: new Date(Date.now() + offsetDays * day),
      description: 'Demo task created by the seed script.',
      completedAt: status === 'completed' ? new Date() : null,
    });

  await createTask(
    'Reconcile April GSTR-2B with purchase register',
    manager,
    lead,
    'in_progress',
    'high',
    3
  );

  await createTask(
    'File GSTR-3B for the month',
    lead,
    emp1,
    'todo',
    'urgent',
    -2
  );

  await createTask(
    'Collect vendor invoices for Q3',
    lead,
    emp2,
    'submitted',
    'medium',
    1
  );

  await createTask(
    'Update HSN codes on item master',
    lead,
    emp1,
    'completed',
    'low',
    -5
  );

  await createTask(
    'Prepare monthly compliance summary',
    admin,
    manager,
    'todo',
    'medium',
    7
  );

  console.log(
    'Demo accounts created. Password: Demo@12345\n' +
    'admin@demo.test\n' +
    'manager@demo.test\n' +
    'lead@demo.test\n' +
    'employee@demo.test\n' +
    'employee2@demo.test'
  );

  process.exit(0);
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
