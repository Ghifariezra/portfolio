import { Buffer } from "node:buffer";
import zlib from "node:zlib";

/**
 * Mengkompresi string panjang (HTML/Text) menjadi format Base64 yang ringkas
 */
export function compressContent(text?: string | null): string | null {
    if (!text) return null;
    try {
        const compressedBuffer = zlib.gzipSync(Buffer.from(text, "utf-8"));
        return compressedBuffer.toString("base64");
    } catch (error) {
        console.error("Gagal melakukan kompresi:", error);
        return text;
    }
}

/**
 * Mengembalikan string Base64 menjadi string teks/HTML semula
 */
export function decompressContent(base64Text?: string | null): string | null {
    if (!base64Text) return null;
    try {
        const buffer = Buffer.from(base64Text, "base64");
        return zlib.gunzipSync(buffer).toString("utf-8");
    } catch (error) {
        console.error("Gagal melakukan dekompresi:", error);
        return base64Text;
    }
}