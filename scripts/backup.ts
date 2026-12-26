// Copy the club's whole Firestore database to a file on this machine, or put such a file back.
//   npm run backup                              writes <home>/ggmv-backup/<time>.json
//   node scripts/backup.ts <file>               dry run: says what restoring <file> would change
//   node scripts/backup.ts <file> --apply       backs up again, then writes those documents back
// Restoring never deletes: documents created after the backup stay.
// The folder is outside the project on purpose: club data must never reach the repository.
import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

type Dump = Record<string, Record<string, FirebaseFirestore.DocumentData>>;

const [file, flag] = process.argv.slice(2);

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT!)) });
const db = getFirestore();

// shortcut: top-level collections only, the app has no subcollections; walk them here if it ever does
const live: Dump = {};
for (const col of await db.listCollections()) {
  live[col.id] = Object.fromEntries((await col.get()).docs.map((d) => [d.id, d.data()]));
}

function backup() {
  const dir = path.join(os.homedir(), 'ggmv-backup');
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(target, JSON.stringify(live, null, 2), { flag: 'wx' });
  // A value JSON cannot hold (a Firestore timestamp, say) would come back changed: say so now, not on restore day
  if (!isDeepStrictEqual(JSON.parse(fs.readFileSync(target, 'utf8')), live)) {
    throw new Error(`Bản sao lưu không khớp với dữ liệu gốc, đừng dùng: ${target}`);
  }
  for (const [name, docs] of Object.entries(live)) console.log(`${name}: ${Object.keys(docs).length}`);
  console.log(`Đã sao lưu và đọc lại khớp: ${target}`);
}

if (!file) {
  backup();
} else {
  const saved: Dump = JSON.parse(fs.readFileSync(file, 'utf8'));
  const writes = Object.entries(saved).flatMap(([name, docs]) =>
    Object.entries(docs)
      .filter(([id, data]) => !isDeepStrictEqual(live[name]?.[id], data))
      .map(([id, data]) => ({ name, id, data })));
  writes.forEach((w) => console.log(`${live[w.name]?.[w.id] ? 'ghi đè' : 'thêm lại'}: ${w.name}/${w.id} ${w.data.title ?? ''}`));
  if (flag === '--apply') {
    backup();
    for (let i = 0; i < writes.length; i += 400) { // a batch holds at most 500 writes
      const batch = db.batch();
      writes.slice(i, i + 400).forEach((w) => batch.set(db.collection(w.name).doc(w.id), w.data));
      await batch.commit();
    }
    console.log(`Đã khôi phục ${writes.length} mục.`);
  } else {
    console.log(`${writes.length} mục sẽ được ghi (chạy thử, thêm --apply để ghi thật).`);
  }
}
