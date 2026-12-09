export declare const parseResume: (resumeText: string) => Promise<{
    name: string | null;
    email: string | null;
    phone: string | null;
    total_years_of_experience: number | null;
    skills: string[] | null;
    experiences: {
        company: string | null;
        role: string | null;
        duration: string | null;
        description: string | null;
        skills_used: string[] | null;
    }[] | null;
    education: string[] | null;
    projects: string[] | null;
    certifications: string[] | null;
} | null>;
export declare const finalScore: (jobDesc: any, resume: any) => Promise<{
    score: number;
    details: string;
} | null>;
//# sourceMappingURL=compareResume.d.ts.map