"use client";

import type { CertificatsImport } from "./useCertificatsImport";

export default function CertificatsZipAdmin({ upload }: { upload: CertificatsImport }) {
  const { file, setFile, resume, setResume, busy, importing, cancelling, done, skipped, total, published, activeFiles, message, importer, reinitialiser, annuler } = upload;
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-[#1F2C3F]">Certificats finisher</h2>
      <p className="text-sm text-stone-600">Importez le ZIP préparé dans Trail Master Hub. Décochez la reprise pour remplacer les certificats existants.</p>
      <p className="text-sm text-stone-600">Pour actualiser la nationalité des certificats déjà publiés, décochez la reprise et réimportez le pack.</p>
      <p className="text-sm font-medium">{published === null ? "Nombre de certificats indisponible." : `${published} certificat(s) publié(s).`}</p>
      <input type="file" accept=".zip,application/zip" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] || null)} />
      {file && <p className="text-sm text-stone-600">{file.name}</p>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={resume} disabled={busy} onChange={(e) => setResume(e.target.checked)} />
        Reprendre l&apos;import (ignorer les certificats déjà publiés)
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!file || busy} onClick={importer} className="bg-[#1F2C3F] text-white px-6 py-2 rounded-full font-medium disabled:opacity-50">Importer les certificats</button>
        <button type="button" disabled={busy || published === null || published === 0} onClick={reinitialiser} className="border border-red-700 text-red-700 px-6 py-2 rounded-full font-medium disabled:opacity-50">Réinitialiser les certificats</button>
        {importing && <button type="button" disabled={cancelling} onClick={annuler} className="border border-stone-400 px-6 py-2 rounded-full disabled:opacity-50">Annuler l’import</button>}
      </div>
      {total > 0 && <div>
        <progress className="w-full" value={done} max={total} aria-label="Progression de l’import des certificats" />
        <p className="text-sm">{done} / {total} certificats traités — {Math.round(done / total * 100)} % ({skipped} déjà publiés)</p>
        {activeFiles.length > 0 && <p className="text-sm text-stone-600">En cours : {activeFiles.join(", ")}</p>}
      </div>}
      {message && <p role="status" className="text-sm text-stone-700">{message}</p>}
    </div>
  );
}
