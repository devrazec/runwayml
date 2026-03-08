import fs from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import * as XLSX from 'xlsx';
import RunwayML, { TaskFailedError } from '@runwayml/sdk';
import 'dotenv/config';
import process from 'process';

// RunwayML client
const client = new RunwayML({
    apiKey: process.env.RUNWAYML_API_KEY,
});

const xlsxPath = 'xlsx/114_Category.xlsx';
const outputDir = 'video/category';

//const xlsxPath = 'xlsx/14_Tense.xlsx';
//const outputDir = 'video/tense';

// Ensure output folder exists
await fs.promises.mkdir(outputDir, { recursive: true });

// Helper: check if file exists
async function fileExists(filePath) {
    try {
        await fs.promises.access(filePath, fs.constants.F_OK);
        return true;
    } catch {
        return false;
    }
}

// Generate audio for all words sequentially
async function generateVideo() {

    const workbook = XLSX.read(fs.readFileSync(xlsxPath));
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonData = XLSX.utils.sheet_to_json(sheet);

    console.log(`📄 Loaded ${jsonData.length} words from ${xlsxPath}`);

    for (const row of jsonData) {
        const fileName = row["id"] + '.mp4';
        const filePath = path.join(outputDir, fileName);

        if (await fileExists(filePath)) {
            console.log(`⏭️ Skipped (already exists): ${filePath}`);
            continue;
        }

        try {

            const imagePath = "image/category/" + row["image"];
            //const imagePath = "image/tense/" + row["image"];
            const imageBuffer = await fs.promises.readFile(imagePath);
            const imageExt = path.extname(row["image"]).slice(1).toLowerCase();
            const mimeType = imageExt === 'jpg' ? 'image/jpeg' : `image/${imageExt}`;
            const promptImage = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;

            const taskOutput = await client.imageToVideo
                .create({
                    model: 'gen4.5',
                    promptImage,
                    promptText: 'Make them move, looping seamlessly, continuous cycle, returns to the starting position.',
                    ratio: '1280:720',
                    duration: 3,
                })
                .waitForTaskOutput();

            // taskOutput.output is an array of video URLs — fetch and pipe to disk
            const videoUrl = taskOutput.output[0];
            const res = await fetch(videoUrl);
            await pipeline(res.body, fs.createWriteStream(filePath));

            console.log(`✅ Downloaded: ${filePath}`);

            // Avoid hitting the API rate limit
            await new Promise(r => setTimeout(r, 300));
        } catch (err) {
            console.error(`❌ Error creating audio for "${fileName}":`, err);
            if (err instanceof TaskFailedError) {
                console.error('Task failed with message:', err.message);
            }
        }
    }

    console.log("🎯 All words processed.");
}

// Run the generator
try {
    await generateVideo();
} catch (err) {
    console.error('❌ Fatal error:', err);
    process.exit(1);
}