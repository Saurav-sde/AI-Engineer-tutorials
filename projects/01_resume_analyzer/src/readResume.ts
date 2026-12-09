import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

// Extract text from a PDF resume
export const readPDF = async (filePath: string): Promise<string> => {
    const buffer = await readFile(filePath);
    const parser = new PDFParse({ data: buffer });
    try {
        const result = await parser.getText();
        return result.text;
    } finally {
        await parser.destroy();
    }
};

// Extract text from a Word (.docx) resume
export const readWord = async (filePath: string): Promise<string> => {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
};

// Pick the right reader based on the file extension
export const readResume = async (resume: string): Promise<string> => {
    const ext = path.extname(resume).toLowerCase();

    let text: string;
    switch (ext) {
        case ".pdf":
            text = await readPDF(resume);
            break;
        case ".docx":
            text = await readWord(resume);
            break;
        case ".doc":
            throw new Error("Old .doc format is not supported. Please save the resume as .docx or .pdf.");
        default:
            throw new Error(`Unsupported resume format: "${ext}". Use .pdf or .docx.`);
    }

    // Clean up extra blank lines / spaces
    return text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
};

export type ResumeFile = {
    fileName: string;
    text: string;
};

// The "resume" folder in the project root (resolved from dist/, so it works no matter where you run the app from)
const DEFAULT_RESUME_DIR = fileURLToPath(new URL("../resume", import.meta.url));

const SUPPORTED_EXTENSIONS = [".pdf", ".docx"];

// Read every supported resume in a folder and return its text
export const readAllResumes = async (folder: string = DEFAULT_RESUME_DIR): Promise<ResumeFile[]> => {
    const entries = await readdir(folder, { withFileTypes: true });

    const files = entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .filter((name) => {
            const supported = SUPPORTED_EXTENSIONS.includes(path.extname(name).toLowerCase());
            if (!supported) console.warn(`Skipping unsupported file: ${name}`);
            return supported;
        });

    const resumes: ResumeFile[] = [];
    for (const fileName of files) {
        try {
            const text = await readResume(path.join(folder, fileName));
            resumes.push({ fileName, text });
        } catch (err) {
            // One bad file shouldn't stop the rest from being read
            console.error(`Failed to read ${fileName}:`, (err as Error).message);
        }
    }

    return resumes;
};
