const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { exports: module.exports, module, require: name => dependencies[name], console, URL, File, Uint8Array, TextDecoder, crypto });
  return module.exports;
}

const cert = load("src/lib/certificats.ts", {});
assert.equal(cert.normaliserNom(" RABÉ  Émilie "), "rabe emilie");
let rows = [];
let uploaded = [];
let failInsert = false;
const storage = {
  upload: async (name, data) => { uploaded.push(name); return { error: null }; },
  remove: async paths => { uploaded = uploaded.filter(p => !paths.includes(p)); return { error: null }; },
  getPublicUrl: path => ({ data: { publicUrl: "https://example.test/" + path } })
};
const db = {
  storage: { from: () => storage },
  from: () => ({
    upsert: async value => { if (failInsert) return { error: { message: "insertion refusée" } }; rows.push(value); return { error: null }; },
    select: () => {
      const filters = [];
      const query = {
        limit: () => query,
        eq: (key, value) => { filters.push([key, value]); return query; },
        then: resolve => resolve({ data: rows.filter(row => filters.every(([key, value]) => row[key] === value)), error: null })
      };
      return query;
    }
  })
};
const route = load("src/app/api/certificats/route.ts", {
  "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
  "@/lib/supabase/admin": { createAdminClient: () => db },
  "@/lib/supabase/require-admin": { requireAdminSession: async () => ({ admin: db }) },
  "@/lib/certificats": cert
});

(async () => {
  const metadata = { dossard: "12", nom: "RABÉ", prenom: "Émilie", course: "Trail", rang_scratch: 2 };
  const request = pdf => ({ formData: async () => ({ get: key => key === "pdf" ? pdf : JSON.stringify(metadata) }) });
  let response = await route.POST(request(new File(["%PDF-content"], "x.pdf")));
  assert.equal(response.status, 200);
  assert.equal(rows[0].nom_normalise, "rabe");
  response = await route.GET({ url: "https://example.test/api/certificats?nom=RABE&prenom=emilie" });
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0].dossard, "12");
  response = await route.GET({ url: "https://example.test/api/certificats?dossard=12" });
  assert.equal(response.body.length, 1);
  response = await route.POST(request(new File(["not pdf"], "x.pdf")));
  assert.equal(response.status, 400);
  failInsert = true;
  response = await route.POST(request(new File(["%PDF-content"], "x.pdf")));
  assert.equal(response.status, 400);
  assert.equal(uploaded.length, 1);
  console.log("certificats API: OK");
})().catch(error => { console.error(error); process.exitCode = 1; });
