const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { exports: module.exports, module, require: name => dependencies[name], console, URL, crypto });
  return module.exports;
}

const cert = load("src/lib/certificats.ts", {});
assert.equal(cert.normaliserNom(" RABÉ  Émilie "), "rabe emilie");
let rows = [];
const files = new Map();
let failInsert = false;
let authorized = true;
let allowed = true;
const signedPaths = [];
let nextId = 0;
let pageLimit = Infinity;
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const storage = {
  createSignedUploadUrl: async () => ({ data: { token: "signed-token" }, error: null }),
  download: async name => files.has(name) ? { data: files.get(name), error: null } : { data: null, error: {} },
  remove: async names => { names.forEach(name => files.delete(name)); return { error: null }; },
  createSignedUrl: async (name, expires) => {
    signedPaths.push({ name, expires });
    return { data: { signedUrl: "https://example.test/signed/" + name }, error: null };
  }
};
const db = {
  storage: { from: () => storage },
  from: () => ({
    upsert: (value, options) => ({
      select: async () => {
        if (failInsert) return { error: { message: "insertion refusée" } };
        const existing = rows.find(row => row.course === value.course && row.dossard === value.dossard);
        if (existing && options.ignoreDuplicates) return { data: [], error: null };
        rows = rows.filter(row => row !== existing);
        rows.push({ ...value, id: existing?.id || uuid(++nextId) });
        return { data: [{ id: rows[rows.length - 1].id }], error: null };
      }
    }),
    delete: () => ({ in: async (_, ids) => { rows = rows.filter(row => !ids.includes(row.id)); return { error: null }; } }),
    select: (_, options) => {
      if (options?.head) return Promise.resolve({ count: rows.length, error: null });
      const filters = [];
      let max = Infinity;
      let after = "";
      const query = {
        limit: n => { max = n; return query; },
        order: () => query,
        gt: (_, value) => { after = value; return query; },
        eq: (key, value) => { filters.push([key, value]); return query; },
        then: resolve => resolve({ data: rows.filter(row => row.id > after && filters.every(([key, value]) => row[key] === value)).sort((a, b) => a.id.localeCompare(b.id)).slice(0, Math.min(max, pageLimit)), error: null })
      };
      return query;
    }
  })
};
const route = load("src/app/api/certificats/route.ts", {
  "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
  "@/lib/supabase/admin": { createAdminClient: () => db },
  "@/lib/supabase/require-admin": { requireAdminSession: async () => authorized ? { admin: db } : { response: { status: 401 } } },
  "@/lib/certificats": cert,
  "@/lib/rate-limit-shared": { clientIp: () => "test", enforceLimits: async () => allowed }
});
const post = body => route.POST({ json: async () => body });
const get = query => route.GET({ url: "https://example.test/api/certificats?" + query });

(async () => {
  const metadata = { dossard: "12", nom: "RABÉ", prenom: "Émilie", course: "Trail", temps: "01:25:30", rang_scratch: 2 };
  authorized = false;
  assert.equal((await post({ action: "prepare" })).status, 401);
  assert.equal((await get("admin=count")).status, 401);
  assert.equal((await get("admin=keys")).status, 401);
  assert.equal((await route.DELETE()).status, 401);
  authorized = true;
  let response = await post({ action: "prepare" });
  assert.equal(response.body.token, "signed-token");
  const firstPath = response.body.path;
  files.set(firstPath, new Blob(["%PDF-content"]));
  response = await post({ action: "finish", path: firstPath, metadata });
  assert.equal(response.status, 200);
  assert.equal(rows[0].nom_normalise, "rabe");
  assert.equal(rows[0].sexe, null);
  assert.equal((await get("nom=RABE&prenom=emilie")).status, 400);
  assert.equal((await get("dossard=12")).status, 400);
  assert.equal((await get("dossard=12&nom=%20%20")).status, 400);
  assert.equal((await get("dossard=12&nom=autre")).body.length, 0);
  assert.equal(signedPaths.length, 0);
  allowed = false;
  assert.equal((await get("dossard=12&nom=rabe")).status, 429);
  allowed = true;
  const found = await get("dossard=12&nom=%20R%20a%20B%C3%A9%20");
  assert.equal(found.body.length, 1);
  assert.equal(found.body[0].dossard, "12");
  assert.equal(found.body[0].temps, "01:25:30");
  assert.equal(found.body[0].rang_scratch, 2);
  assert.equal(found.body[0].url, "https://example.test/signed/" + firstPath);
  assert.equal(found.body[0].fichier_pdf, undefined);
  assert.equal(signedPaths[0].expires, 300);
  assert.equal((await get("dossard=13&nom=rabe")).body.length, 0);
  assert.equal(signedPaths.length, 1);
  rows.push({ id: uuid(500), dossard: "12", nom: "RA BÉ", prenom: "Test", course: "VTT", fichier_pdf: "second.pdf" });
  rows.push({ id: uuid(501), dossard: "12", nom: "Autre", prenom: "Test", course: "VTT", fichier_pdf: "autre.pdf" });
  pageLimit = 1;
  assert.equal((await get("dossard=12&nom=rabe")).body.length, 2);
  assert.equal(signedPaths.some(entry => entry.name === "autre.pdf"), false);
  assert.equal((await get("dossard=12&nom=ra-be")).body.length, 0);
  pageLimit = Infinity;
  rows = rows.filter(row => row.id !== uuid(500) && row.id !== uuid(501));
  assert.equal((await get("admin=count")).body.count, 1);
  assert.equal((await get("admin=keys")).body.rows.length, 1);
  assert.equal((await get("admin=keys&after=invalid")).status, 400);
  response = await post({ action: "prepare" });
  files.set(response.body.path, new Blob(["%PDF-content"]));
  const duplicate = await post({ action: "finish", path: response.body.path, metadata: { ...metadata, sexe: "F" }, resume: true });
  assert.equal(duplicate.body.skipped, true);
  assert.equal(rows[0].sexe, null);
  assert.equal(files.has(response.body.path), false);
  response = await post({ action: "prepare" });
  files.set(response.body.path, new Blob(["%PDF-content"]));
  const secondMetadata = { ...metadata, dossard: "13", sexe: "F" };
  assert.equal((await post({ action: "finish", path: response.body.path, metadata: secondMetadata, resume: true })).body.skipped, false);
  assert.equal(rows.find(row => row.dossard === "13").sexe, "F");
  assert.equal((await get(`admin=keys&after=${uuid(1)}`)).body.rows.length, 1);
  assert.equal((await post({ action: "finish", path: "../unexpected.pdf", metadata })).status, 400);
  response = await post({ action: "prepare" });
  files.set(response.body.path, new Blob(["not pdf"]));
  assert.equal((await post({ action: "finish", path: response.body.path, metadata })).status, 400);
  assert.equal(files.has(response.body.path), false);
  response = await post({ action: "prepare" });
  files.set(response.body.path, new Blob(["%PDF-content"]));
  failInsert = true;
  assert.equal((await post({ action: "finish", path: response.body.path, metadata })).status, 400);
  assert.equal(files.has(response.body.path), false);
  failInsert = false;
  assert.equal((await route.DELETE()).body.deleted, 2);
  assert.equal(rows.length, 0);
  assert.equal(files.has(firstPath), false);
  assert.equal((await route.DELETE()).body.deleted, 0);
  rows = Array.from({ length: 101 }, (_, i) => ({ id: uuid(i + 1), fichier_pdf: `legacy-${i}.pdf` }));
  assert.equal((await route.DELETE()).body.deleted, 100);
  assert.equal((await route.DELETE()).body.deleted, 1);
  assert.equal((await route.DELETE()).body.deleted, 0);
  console.log("certificats API: OK");
})().catch(error => { console.error(error); process.exitCode = 1; });
