"use client";

export default function CertificatPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <iframe
        src="https://trail-master-hub-tafaray.web.app/index.html?public=1"
        className="flex-1 w-full border-0"
        title="Certificats Trail Tafaray"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-popups-to-escape-sandbox"
      />
    </div>
  );
}