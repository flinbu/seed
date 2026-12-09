"use client";
// The download icons render on the client. Drawn on the server, Turbopack sometimes resolved lucide-react's Icon to
// an object in this page's chunk and the static build failed ("Element type is invalid"), depending on chunk sizes.
export { Download, FileText } from "lucide-react";
