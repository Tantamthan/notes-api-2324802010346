require('dotenv').config();
const mongoose = require('mongoose');
const Note = require('../src/models/note');
const pick = (r) => (Array.isArray(r) ? r[0] : r).executionStats;

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const q = () => Note.find({ tags: 'docker' }).sort({ createdAt: -1 }).limit(50);
  const a = pick(await q().hint({ tags: 1 }).explain('executionStats'));
  await Note.collection.createIndex({ tags: 1, createdAt: -1 });
  const b = pick(await q().hint({ tags: 1, createdAt: -1 }).explain('executionStats'));
  await Note.collection.dropIndex('tags_1_createdAt_-1');
  console.table({
    'Chỉ mục {tags}':           { keysExamined: a.totalKeysExamined, docsExamined: a.totalDocsExamined, returned: a.nReturned },
    'Chỉ mục {tags, createdAt}': { keysExamined: b.totalKeysExamined, docsExamined: b.totalDocsExamined, returned: b.nReturned }
  });
  await mongoose.disconnect();
})();
