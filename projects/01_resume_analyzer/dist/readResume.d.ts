export declare const readPDF: (filePath: string) => Promise<string>;
export declare const readWord: (filePath: string) => Promise<string>;
export declare const readResume: (resume: string) => Promise<string>;
export type ResumeFile = {
    fileName: string;
    text: string;
};
export declare const readAllResumes: (folder?: string) => Promise<ResumeFile[]>;
//# sourceMappingURL=readResume.d.ts.map