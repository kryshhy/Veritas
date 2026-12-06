import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { Issuer } from '../models/Issuer.js';
import { Certificate } from '../models/Certificate.js';
import { hashBuffer } from './certUtils.js';
import { generateCertificatePdf } from './pdfGenerator.js';

const DEMO_ISSUER = {
  name: 'Krish Yadav',
  organization: 'BMS College of Engineering',
  email: 'admin@veritas.edu',
  password: 'VeritasDemo123!',
};

const DEMO_CERTIFICATES = [
  {
    certId: 'CERT-BMS001',
    studentName: 'Aarav Sharma',
    course: 'B.E. Computer Science & Engineering',
    year: 2024,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS002',
    studentName: 'Diya Nair',
    course: 'B.E. Information Science & Engineering',
    year: 2024,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS003',
    studentName: 'Rohan Kulkarni',
    course: 'B.E. Electronics & Communication Engineering',
    year: 2023,
    grade: 'First Class',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS004',
    studentName: 'Ananya Deshpande',
    course: 'B.E. Artificial Intelligence & Machine Learning',
    year: 2025,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS005',
    studentName: 'Vikramaditya Rao',
    course: 'B.E. Mechanical Engineering',
    year: 2023,
    grade: 'First Class',
    status: 'revoked',
  },
  {
    certId: 'CERT-BMS006',
    studentName: 'Meera Krishnan',
    course: 'M.Tech. Computer Science & Engineering',
    year: 2024,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS007',
    studentName: 'Siddharth Hegde',
    course: 'B.E. Computer Science & Data Science',
    year: 2025,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS008',
    studentName: 'Kavya Bhat',
    course: 'B.E. Biotechnology',
    year: 2022,
    grade: 'First Class',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS009',
    studentName: 'Arjun Menon',
    course: 'B.E. Aerospace Engineering',
    year: 2024,
    grade: 'Second Class',
    status: 'revoked',
  },
  {
    certId: 'CERT-BMS010',
    studentName: 'Priya Venkatesh',
    course: 'Master of Computer Applications (MCA)',
    year: 2024,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS011',
    studentName: 'Nikhil Gowda',
    course: 'B.E. Electrical & Electronics Engineering',
    year: 2023,
    grade: 'First Class',
    status: 'valid',
  },
  {
    certId: 'CERT-BMS012',
    studentName: 'Ishita Joshi',
    course: 'B.E. Civil Engineering',
    year: 2024,
    grade: 'First Class with Distinction',
    status: 'valid',
  },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌ MONGODB_URI is not defined in environment variables.');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri);
    console.log('Connected to MongoDB for seeding.');

    // Idempotent check: update in place if already exists, otherwise create
    let issuer = await Issuer.findOne({ email: DEMO_ISSUER.email });

    if (issuer) {
      issuer.name = DEMO_ISSUER.name;
      issuer.organization = DEMO_ISSUER.organization;
      await issuer.save();
      console.log(`✅ Updated existing demo issuer: ${DEMO_ISSUER.name} (${DEMO_ISSUER.organization}) [${DEMO_ISSUER.email}]`);
    } else {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(DEMO_ISSUER.password, salt);

      issuer = await Issuer.create({
        name: DEMO_ISSUER.name,
        organization: DEMO_ISSUER.organization,
        email: DEMO_ISSUER.email,
        passwordHash,
      });

      console.log(`✅ Demo issuer created successfully: ${DEMO_ISSUER.name} (${DEMO_ISSUER.organization}) [${DEMO_ISSUER.email}]`);
    }

    // Seed realistic BMSCE certificates (mix of valid and revoked) idempotently
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    let createdCount = 0;

    for (const item of DEMO_CERTIFICATES) {
      const exists = await Certificate.exists({ certId: item.certId });
      if (exists) continue;

      const verifyUrl = `${clientUrl}/verify?id=${item.certId}`;
      const qrBuffer = await QRCode.toBuffer(verifyUrl, { width: 160, margin: 1 });
      const pdfBuffer = await generateCertificatePdf({
        studentName: item.studentName,
        course: item.course,
        year: item.year,
        grade: item.grade,
        certId: item.certId,
        issuedAt: new Date(`${item.year}-06-15T10:00:00Z`),
        organization: issuer.organization,
        qrBuffer,
      });

      await Certificate.create({
        certId: item.certId,
        studentName: item.studentName,
        course: item.course,
        year: item.year,
        grade: item.grade,
        fileHash: hashBuffer(pdfBuffer),
        issuerId: issuer._id,
        status: item.status,
      });
      createdCount += 1;
    }

    console.log(`✅ Certificate seeding complete: ${createdCount} newly created (${DEMO_CERTIFICATES.length} total demo BMSCE records).`);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  }
}

seed();
