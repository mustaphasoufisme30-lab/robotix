import express from "express";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import rateLimit from "express-rate-limit";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const app = express();
const PORT = process.env.PORT || 3000;

// Dossier de stockage ISOLÉ hors du dossier public (jamais exposé directement en HTTP)
const STORAGE_DIR = path.resolve("./storage_uploads");
await fs.mkdir(STORAGE_DIR, { recursive: true });

// Liste blanche stricte : type MIME détecté -> extension sûre
const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["application/pdf", ".pdf"],
]);

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo

// Limitation du débit (anti-abus / bots sur l'upload)
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // max 20 uploads par IP toutes les 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes d'upload. Réessayez plus tard." },
});

// Stockage temporaire en mémoire (avec limite de taille stricte)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

// Fonction utilitaire : valider le nom de fichier généré (anti-path traversal)
function isSafeStoredName(filename) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i.test(
    filename
  );
}

// Route d'upload sécurisé
app.post("/api/upload", uploadLimiter, (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "Fichier trop volumineux (max 5 Mo)." });
      }
      return res.status(400).json({ error: "Erreur lors de la réception du fichier." });
    }
    if (err) {
      return res.status(400).json({ error: "Requête d'upload invalide." });
    }
    if (!req.file || !req.file.buffer?.length) {
      return res.status(400).json({ error: "Aucun fichier reçu." });
    }

    try {
      // 1. Détection du type réel via les magic bytes
      const detected = await fileTypeFromBuffer(req.file.buffer);
      if (!detected || !ALLOWED_TYPES.has(detected.mime)) {
        return res.status(415).json({
          error: "Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP, PDF.",
        });
      }

      const safeExt = ALLOWED_TYPES.get(detected.mime);
      const safeId = crypto.randomUUID();
      const safeFilename = `${safeId}${safeExt}`;
      const targetPath = path.join(STORAGE_DIR, safeFilename);

      // Sécurité supplémentaire : vérifier que le chemin final reste bien dans STORAGE_DIR
      const resolvedTarget = path.resolve(targetPath);
      if (!resolvedTarget.startsWith(STORAGE_DIR + path.sep)) {
        return res.status(400).json({ error: "Chemin de destination invalide." });
      }

      let finalBuffer = req.file.buffer;

      // 2. Assainissement des images : ré-encodage et suppression des métadonnées
      if (detected.mime.startsWith("image/")) {
        let pipeline = sharp(req.file.buffer, {
          failOn: "error",
          limitInputPixels: 25_000_000, // protège contre les "decompression bombs" d'image
        }).rotate(); // applique l'orientation EXIF puis retire les métadonnées par défaut

        if (detected.mime === "image/jpeg") {
          pipeline = pipeline.jpeg({ quality: 85, mozjpeg: true });
        } else if (detected.mime === "image/png") {
          pipeline = pipeline.png({ compressionLevel: 8 });
        } else if (detected.mime === "image/webp") {
          pipeline = pipeline.webp({ quality: 85 });
        }

        finalBuffer = await pipeline.toBuffer();
      }

      // 3. Écriture atomique / sécurisée hors du webroot
      await fs.writeFile(resolvedTarget, finalBuffer, { mode: 0o600 });

      return res.status(201).json({
        message: "Fichier validé et enregistré en toute sécurité.",
        fileId: safeFilename,
        mimeType: detected.mime,
        size: finalBuffer.length,
        downloadUrl: `/api/files/${encodeURIComponent(safeFilename)}`,
      });
    } catch (processingError) {
      // Ne jamais exposer les détails techniques de l'erreur au client
      return res.status(422).json({
        error: "Le fichier n'a pas pu être traité ou est corrompu.",
      });
    }
  });
});

// Route de téléchargement sécurisé (force l'attachement et bloque le MIME sniffing)
app.get("/api/files/:filename", async (req, res) => {
  const { filename } = req.params;

  if (!isSafeStoredName(filename)) {
    return res.status(400).json({ error: "Identifiant de fichier invalide." });
  }

  const filePath = path.resolve(STORAGE_DIR, filename);
  if (!filePath.startsWith(STORAGE_DIR + path.sep)) {
    return res.status(403).json({ error: "Accès refusé." });
  }

  try {
    await fs.access(filePath);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.sendFile(filePath);
  } catch {
    return res.status(404).json({ error: "Fichier introuvable." });
  }
});

app.listen(PORT, () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
