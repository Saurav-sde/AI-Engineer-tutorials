import client from "./config.js";
import { z } from "zod";
import { zodTextFormat } from "openai/helpers/zod.js";
import type { Message } from "./config.js";


const MatchResult = z.object({
    score: z.number(),
    details: z.string(),
});


const ExperienceSchema = z.object({
    company: z.string().nullable(),
    role: z.string().nullable(),
    duration: z.string().nullable(),
    description: z.string().nullable(),
    skills_used: z.array(z.string()).nullable(),
});


const ResumeSchema = z.object({
    name: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),

    total_years_of_experience: z.number().nullable(),

    skills: z.array(z.string()).nullable(),
    experiences: z.array(ExperienceSchema).nullable(),
    education: z.array(z.string()).nullable(),
    projects: z.array(z.string()).nullable(),
    certifications: z.array(z.string()).nullable()
});


export const parseResume = async (resumeText: string) => {
    const sys_msg: Message = {
        role: 'system',
        content: `
            You are an expert resume parser.

            Extract information from the resume based on its meaning,
            not only based on exact section headings.

            Different resumes may use different headings.
            For example:
            - Experience
            - Professional Experience
            - Work History
            - Employment
            - Internships

            These may all contain relevant experience.

            Skills may also appear in the skills section, work experience,
            internships or projects.

            Return ONLY valid JSON matching this schema: ${ResumeSchema}
            
            Important rules:
            1. Do not invent information.
            2. If a value is not available, return null.
            3. If a list has no information, return an empty list.
            4. Include internships inside experiences.
            5. Extract skills mentioned across the entire resume.
    
        `
    }

    const user_msg: Message = {
        role: 'user',
        content: `Extract structured information from the following resume: ${resumeText}`
    }

    const Messages: Message[] = [sys_msg, user_msg];

    const response = await client.responses.parse({
        model: 'gpt-5.4',
        input: Messages,
        text: {
            format: zodTextFormat(ResumeSchema, "resume")
        }
    })

    return response.output_parsed;
}


export const finalScore = async (jobDesc: any, resume: any) => {
    const sys_msg: Message = {
        role: 'system',
        content: `
            You are an expert HR Recruiter.
            
            Compare the candidate's resume with the job description.

            Return JSON matching this schema: ${JSON.stringify(z.toJSONSchema(MatchResult))}

            Give me:
            1. Candidate name
            2. Matching skills
            3. Missing important skills
            4. Whether experience requirement is met
            5. Overall match percentage from 0 to 100
            6. A short final verdict

            Keep the response concise and easy to read.
        `
    }

    const user_msg: Message = { 
        role: 'user',
        content: `Compare the following job description and resume, and return a match score between 0 and 100, along with details of the match: ${JSON.stringify(jobDesc)}, ${JSON.stringify(resume)}`
    }

    const Messages: Message[] = [sys_msg, user_msg];
    const response = await client.responses.parse({
        model: 'gpt-5.4',
        input: Messages,
        text: {
            format: zodTextFormat(MatchResult, "match_result")
        }
    });

    return response.output_parsed;
}    

