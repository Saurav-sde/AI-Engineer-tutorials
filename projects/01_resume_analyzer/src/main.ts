import { z } from "zod";
import { zodTextFormat } from "openai/helpers/zod.js";
import client from "./config.js";
import type { Message } from "./config.js";
import {readAllResumes} from "./readResume.js";
import { finalScore, parseResume } from "./compareResume.js";


const job_description: string = `
Description
Do you want to solve real customer problems through innovative technology? Do you enjoy working on scalable services in a collaborative team environment? Do you want to see your code directly impact millions of customers worldwide?

At Amazon, we hire the best minds in technology to innovate and build on behalf of our customers. Customer obsession is part of our company DNA, which has made us one of the world's most beloved brands.

Our Software Development Engineers (SDEs) use modern technology to solve complex problems while seeing their work's impact first-hand. The challenges SDEs solve at Amazon are meaningful and influence millions of customers, sellers, and products globally. We seek individuals passionate about creating new products, features, and services while managing ambiguity in an environment where development cycles are measured in weeks, not years.

At Amazon, we believe in ownership at every level. As an SDE-I, you'll own the entire lifecycle of your code - from design through deployment and ongoing operations. This ownership mindset, combined with our commitment to operational excellence, ensures we deliver the highest quality solutions for our customers.

We're looking for curious minds who think big and want to define tomorrow's technology. At Amazon, you'll grow into the high-impact engineer you know you can be, supported by a culture of learning and mentorship. Every day brings exciting new challenges and opportunities for personal growth.
Key job responsibilities
• Collaborate and communicate effectively with experienced cross-disciplinary Amazonians to design, build, and operate innovative products and services that delight our customers, while participating in technical discussions to drive solutions forward.
• Design and develop scalable solutions using cloud-native architectures and microservices in a large distributed computing environment.
• Participate in code reviews and contribute to technical documentation.
• Build and maintain resilient distributed systems that are scalable, fault-tolerant, and cost-effective.
• Leverage and contribute to the development of GenAI and AI-powered tools to enhance development productivity while staying current with emerging technologies.
• Write clean, maintainable code following best practices and design patterns.
• Work in an agile environment practicing CI/CD principles while participating in operational responsibilities including on-call duties.
• Demonstrate operational excellence through monitoring, troubleshooting, and resolving production issues.

Basic Qualifications
- Experience with at least one general-purpose programming language such as Java, Python, C++, C#, Go, Rust, or TypeScript
- Experience with data structure implementation, basic algorithm development, and/or object-oriented design principles
- Currently has, or is in the process of obtaining a bachelor’s degree in Computer Science, Computer Engineering, Data Science, Information Systems, or related STEM fields
- Must be 18 years of age of older
Preferred Qualifications
- Experience from previous technical internship(s) or demonstrated project experience
- Experience with one or more of the following: AI tools for development productivity, Cloud platforms (preferably AWS), Database systems (SQL and NoSQL), Contributing to open-source projects, Version control systems, Debugging and troubleshooting complex systems
- Demonstrated ability to learn and adapt to new technologies quickly
- Basic understanding of software development lifecycle (SDLC)
- Strong problem-solving and analytical skills
- Excellent written and verbal communication skills

`

const JobDescSchema =  z.object({
    role: z.string(),
    required_skills: z.array(z.string()),
    preferred_skills: z.array(z.string()),
    minimum_experience: z.number().nullable(),
    education_requirements: z.array(z.string()),
    responsibilities: z.array(z.string())
})

const system_msg : Message = {
    role: 'system',
    content: `
        You are an expert HR assistant.

        Your job is to analyze job descriptions and extract
        structured information from them.

        Return ONLY valid JSON matching this schema: {JobDescSchema}

        IMPORTANT:
        Do NOT return the schema itself.
        Do NOT return fields like "properties", "title" or "type".
        Fill the schema with actual information extracted from the job description.

        If minimum experience is not mentioned, return null.
        If information for a list is missing, return an empty list.
        Do not invent information.
    `
}


const user_msg: Message = {
    role: 'user',
    content: `Analyze the following job description and extract the structured information: ${job_description}`
};

const Messages: Message[] = [system_msg, user_msg];

const response = await client.responses.parse({
    model: 'gpt-5.4',
    input: Messages,
    text: {
        format: zodTextFormat(JobDescSchema, "job_description")
    }
});
const job_desc = response.output_parsed;


type Result = {
    name: string | null;
    score: number | null;
    details: string | null;
}
const allResults: Result[] = [];

const resumeFiles = await readAllResumes();
for (const resumeFile of resumeFiles) {
    const resumeText = resumeFile.text;

    const parsedResume = await parseResume(resumeText);
    await new Promise((resolve) => setTimeout(resolve, 5000)); // Sleep for 5 second to avoid rate limiting

    console.log(`Comparing resume: ${resumeFile.fileName}`);
    const result = await finalScore(job_desc, parsedResume);
    console.log(`Score for ${resumeFile.fileName}: ${result?.score ?? 'N/A'}`);
    
    allResults.push({ 
        name: resumeFile.fileName, 
        score: result?.score ?? null, 
        details: result?.details ?? null
    });

    await new Promise((resolve) => setTimeout(resolve, 5000)); // Sleep for 5 second to avoid rate limiting

}

allResults.sort((a, b) => (b.score || 0) - (a.score || 0));

console.log("Final Results:");
console.log(JSON.stringify(allResults, null, 2));
 