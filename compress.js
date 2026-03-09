import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import process from 'process';

const execFileAsync = promisify(execFile);

//const inputDir = 'video/category';
//const outputDir = 'video/category/compressed';

const inputDir = 'video/tense';
const outputDir = 'video/tense/compressed';

// Ensure output folder exists
await fs.promises.mkdir(outputDir, { recursive: true });

// Resize and compress video using ffmpeg (H.264, CRF 28, 640px wide)
async function compressVideo(inputPath, outputPath) {
    await execFileAsync('ffmpeg', [
        '-i', inputPath,
        '-vf', 'scale=640:-2',   // 640px wide, height auto-calculated (must be even)
        '-c:v', 'libx264',
        '-crf', '28',
        '-preset', 'fast',
        '-movflags', '+faststart',
        '-y', outputPath,
    ]);
}

// scale=1280:-2 → 1280px wide (HD)
// scale=480:-2 → 480px wide (smaller)
// scale=320:-2 → 320px wide (very small)

// Helper: check if file exists
async function fileExists(filePath) {
    try {
        await fs.promises.access(filePath, fs.constants.F_OK);
        return true;
    } catch {
        return false;
    }
}

async function compressAll() {
    const files = (await fs.promises.readdir(inputDir))
        .filter(f => f.endsWith('.mp4'));

    console.log(`📄 Found ${files.length} videos in ${inputDir}`);

    for (const file of files) {
        const inputPath = path.join(inputDir, file);
        const outputPath = path.join(outputDir, file);

        if (await fileExists(outputPath)) {
            console.log(`⏭️ Skipped (already exists): ${outputPath}`);
            continue;
        }

        try {
            console.log(`🎬 Compressing: ${file}`);
            await compressVideo(inputPath, outputPath);
            console.log(`✅ Done: ${outputPath}`);
        } catch (err) {
            console.error(`❌ Error compressing "${file}":`, err.message);
        }
    }

    console.log("🎯 All videos processed.");
}

try {
    await compressAll();
} catch (err) {
    console.error('❌ Fatal error:', err);
    process.exit(1);
}
