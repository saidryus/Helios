// Copy the existing local Helios database into MongoDB Atlas without deleting
// anything on either side. Run from server/ with:
//
//   MONGO_URI_ATLAS="mongodb+srv://..." npm run migrate:atlas
//
// Optional overrides:
//   MONGO_URI_LOCAL / MONGO_DB_LOCAL / MONGO_DB_ATLAS
//   MIGRATE_DRY_RUN=1

require('dotenv').config();

const { MongoClient } = require('mongodb');
const dns = require('dns');

// Some local resolvers refuse SRV queries. Use public DNS for Atlas lookups.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const SOURCE_URI = process.env.MONGO_URI_LOCAL || process.env.MONGO_URI;
const TARGET_URI = process.env.MONGO_URI_ATLAS;
const DRY_RUN = process.env.MIGRATE_DRY_RUN === '1' || process.argv.includes('--dry-run');

function dbNameFromUri(uri, fallback) {
  try {
    const name = new URL(uri).pathname.replace(/^\//, '').split(/[/?]/)[0];
    return name || fallback;
  } catch {
    return fallback;
  }
}

const SOURCE_DB = process.env.MONGO_DB_LOCAL || dbNameFromUri(SOURCE_URI, 'helios');
const TARGET_DB = process.env.MONGO_DB_ATLAS || dbNameFromUri(TARGET_URI, 'helios');

async function main() {
  if (!SOURCE_URI || !TARGET_URI) {
    throw new Error('Set MONGO_URI (local) and MONGO_URI_ATLAS (Atlas) before migrating');
  }
  if (SOURCE_URI === TARGET_URI) {
    throw new Error('Source and target URIs are identical — refusing to migrate');
  }

  console.log(`Source: ${SOURCE_URI} (db=${SOURCE_DB})`);
  console.log(`Target: ${TARGET_URI.replace(/:[^:@]+@/, ':***@')} (db=${TARGET_DB})`);
  if (DRY_RUN) console.log('DRY RUN — no documents will be written');

  const source = new MongoClient(SOURCE_URI);
  const target = new MongoClient(TARGET_URI, {
    retryWrites: true,
    serverSelectionTimeoutMS: 15000,
  });

  try {
    await Promise.all([source.connect(), target.connect()]);
    const src = source.db(SOURCE_DB);
    const dst = target.db(TARGET_DB);

    const collections = (await src.listCollections().toArray())
      .filter(c => !c.name.startsWith('system.'))
      .map(c => c.name)
      .sort();

    for (const name of collections) {
      const srcColl = src.collection(name);
      const dstColl = dst.collection(name);
      const total = await srcColl.countDocuments({});
      let copied = 0;
      let lastId = null;

      while (true) {
        const query = lastId === null ? {} : { _id: { $gt: lastId } };
        const batch = await srcColl.find(query).sort({ _id: 1 }).limit(500).toArray();
        if (!batch.length) break;
        if (!DRY_RUN) {
          await dstColl.bulkWrite(
            batch.map(doc => ({
              replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
            })),
            { ordered: false }
          );
        }
        copied += batch.length;
        lastId = batch[batch.length - 1]._id;
      }

      const targetCount = DRY_RUN ? copied : await dstColl.countDocuments({});
      console.log(`${name}: source=${total} copied=${copied} target=${targetCount}`);
    }

    if (!DRY_RUN) {
      for (const name of collections) {
        const srcColl = src.collection(name);
        const dstColl = dst.collection(name);
        for (const index of await srcColl.indexes()) {
          const { key, ...options } = index;
          try {
            await dstColl.createIndex(key, options);
          } catch (err) {
            console.warn(`  index ${name}.${JSON.stringify(key)} skipped: ${err.message}`);
          }
        }
      }
    }

    console.log(DRY_RUN ? 'Dry run complete.' : 'Migration complete. Local database untouched.');
  } finally {
    await Promise.all([source.close(), target.close()]);
  }
}

main().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
