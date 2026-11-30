const fs = require('fs');
const path = require('path');

// 1. Patch prisma/mysql-schema.prisma
const schemaPath = path.join(__dirname, 'prisma', 'mysql-schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

schema = schema.replace(/(model\s+IsOnWhatsapp\s*\{[\s\S]*?)(\r?\n\s*\})/, (match, body, closing) => {
  if (/\blid\b/.test(body)) return match;
  return `${body}\n  lid        String?  @db.VarChar(100)${closing}`;
});

schema = schema.replace(/(model\s+Label\s*\{[\s\S]*?)(\r?\n\s*\})/, (match, body, closing) => {
  if (/@@unique\(\[labelId,\s*instanceId\]\)/.test(body)) return match;
  return `${body}\n\n  @@unique([labelId, instanceId])${closing}`;
});

fs.writeFileSync(schemaPath, schema, 'utf8');
console.log('Patched prisma/mysql-schema.prisma');

// 2. Convert PostgreSQL JSON path arrays (['a', 'b']) to MySQL JSONPath ('$.a.b')
const tsFiles = [
  'src/api/integrations/channel/meta/whatsapp.business.service.ts',
  'src/api/integrations/channel/whatsapp/whatsapp.baileys.service.ts',
  'src/api/integrations/chatbot/chatwoot/services/chatwoot.service.ts',
  'src/api/services/channel.service.ts',
];

const jsonPathRegex = /path:\s*\[\s*(['"][^'"]+['"](?:\s*,\s*['"][^'"]+['"])*)\s*\]/g;

for (const relFile of tsFiles) {
  const fullPath = path.join(__dirname, relFile);
  if (!fs.existsSync(fullPath)) continue;

  const original = fs.readFileSync(fullPath, 'utf8');
  const updated = original.replace(jsonPathRegex, (_, inner) => {
    const parts = inner
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''));
    return `path: '$.${parts.join('.')}'`;
  });

  if (updated !== original) {
    fs.writeFileSync(fullPath, updated, 'utf8');
    console.log(`Patched JSON paths in ${relFile}`);
  }
}
