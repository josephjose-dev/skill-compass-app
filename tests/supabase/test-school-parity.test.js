const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Inspect the effective RPC after the ordered migrations, not a copied SQL regex.
test('shared test-School rule agrees with the latest SQL staff_test predicate', async () => {
  const { isTestSchool } = await import('../../assets/admin/admin-policy.mjs');
  const dir = path.resolve(__dirname, '../../supabase/migrations');
  let predicate;
  for (const name of fs.readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) {
    const sql = fs.readFileSync(path.join(dir, name), 'utf8');
    const rpc = sql.match(/create(?: or replace)? function public\.save_school_response\(p_row jsonb\)[\s\S]*?as \$\$([\s\S]*?)\$\$;/i);
    if (!rpc) continue;
    const rule = rpc[1].match(/if r\.school_code ~ '([^']+)' then r\.source := 'staff_test'; end if;/);
    assert.ok(rule, `${name}: expected explicit School predicate in save_school_response`);
    predicate = new RegExp(rule[1]);
  }
  assert.ok(predicate, 'SQL staff_test predicate exists');
  for (const [code, expected] of [
    ['099', false], ['100', false], ['899', false], ['900', true],
    ['999', true], ['1000', false], ['TEST-x', true], ['junk', false]
  ]) {
    assert.equal(isTestSchool(code), expected, `shared rule: ${code}`);
    assert.equal(predicate.test(code), expected, `SQL rule: ${code}`);
    assert.equal(isTestSchool(code), predicate.test(code), `JS/SQL parity: ${code}`);
  }
});

// This architectural assertion is required by #29: callers import one definition.
test('submit, admin and export import the single test-School definition', () => {
  const root = path.resolve(__dirname, '../..');
  for (const name of ['netlify/functions/submit.mjs', 'netlify/functions/admin-api.mjs',
    'netlify/functions/lib/exportBundle.mjs']) {
    const source = fs.readFileSync(path.join(root, name), 'utf8');
    assert.match(source, /import.*isTestSchool.*from.*admin-policy\.mjs/, name);
    assert.doesNotMatch(source, /\^9|startsWith\(['"]TEST-/, `${name}: duplicated test-School rule`);
  }
});
